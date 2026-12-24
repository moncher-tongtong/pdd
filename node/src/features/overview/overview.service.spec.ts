import { Logger, NotFoundException } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import type { DirectoryService } from '../directory/directory.service.js';
import type { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import type { Notice, Waiting } from '../notice/entities/notice.entity.js';
import type { TaskResponse } from '../task/interfaces/task-response.interface.js';
import type { Work } from '../work/entities/work.entity.js';
import { OverviewService } from './overview.service.js';

const stub = <Service>(service: object): Service => service as Service;

/** 프로젝트마다 어느 서비스에 물어도 이대로 답해요. `Error`면 그 프로젝트를 읽지 못해요. */
type Answers = Record<string, Partial<TaskResponse>[] | Work[] | Waiting | Error>;

/** `apps`에 Shop과 Cafe가, `lab`에 Tool이 있어요. */
function gathering(answers: Answers): OverviewService {
  const project = (id: string): object => ({ id, name: id, private: true });
  const workspaces = [
    { id: 'apps', showsProjects: true, projects: ['Shop', 'Cafe'].map(project) },
    { id: 'lab', showsProjects: false, projects: ['Tool'].map(project) },
  ];
  const ask = async <Answer>(id: string, question: (app: INestApplicationContext) => Answer) => {
    const answer = answers[id];
    if (answer instanceof Error) throw answer;
    return question(stub({ get: () => ({ list: () => answer ?? [], find: () => answer ?? QUIET }) }));
  };
  return new OverviewService(
    stub<DirectoryService>({
      find: () => ({ workspaces }),
      projects: () => workspaces.flatMap(({ projects }) => projects),
    }),
    stub<RunningProjects>({ ask }),
  );
}
const QUIET: Waiting = { count: 0, notices: [] };

const waiting = (id: string, createdAt: number, mine = true): Partial<TaskResponse> => ({
  id,
  state: 'waiting',
  createdAt,
  mine,
  votes: [],
});
const closed = (id: string, createdAt: number): Partial<TaskResponse> => ({
  ...waiting(id, 0, false),
  state: 'approved',
  votes: [{ member: 'owner', name: '나', roles: [], approve: true, createdAt }],
});
const answered = (at: number): Notice => ({
  kind: 'answered',
  requestId: 'a',
  title: '공유',
  body: 'AI가 답했어요.',
  at,
});

describe('여러 프로젝트의 것', () => {
  beforeEach(() => void vi.useFakeTimers({ now: 10_000 }));
  afterEach(() => void vi.useRealTimers());

  it('결정을 내 차례인 것, 남을 기다리는 것, 끝난 것으로 나누고 프로젝트를 섞어 늘어놓아요', async () => {
    const service = gathering({
      Shop: [waiting('a', 1), waiting('b', 4), waiting('c', 3, false), closed('d', 5)],
      Cafe: [waiting('a', 2), waiting('e', 2, false), closed('f', 6)],
      Tool: [waiting('g', 0)],
    });
    const { mine, others, closed: done } = await service.tasks('apps', 'owner');
    const names = (tasks: typeof mine): string[] => tasks.map(({ id, project }) => `${project.name} ${id}`);
    expect([mine, others, done].map(names)).toEqual([
      ['Shop a', 'Cafe a', 'Shop b'],
      ['Cafe e', 'Shop c'],
      ['Cafe f', 'Shop d'],
    ]);
    expect(mine[0].project).toEqual({ id: 'Shop', name: 'Shop' });
  });

  it('하는 일은 먼저 시작한 것부터, 차례를 기다리는 것은 맨 뒤에 늘어놓아요', async () => {
    const work = (id: string, startedAt?: number): Work => ({
      kind: 'building',
      id,
      label: id,
      doing: '구현 중',
      startedAt,
    });
    const service = gathering({ Shop: [work('a'), work('b', 3)], Cafe: [work('c', 2), work('d')] });
    const works = await service.works('apps', 'owner');
    expect(works.map(({ id }) => id)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('처음 물으면 비어 있고, 다음부터는 그 사이에 생긴 것만 한 번씩 먼저 일어난 것부터 내놓아요', async () => {
    const [shop, cafe] = [QUIET, QUIET].map((quiet) => structuredClone(quiet));
    const service = gathering({ Shop: shop, Cafe: cafe });
    shop.notices.push(answered(9));
    const { cursor, notices } = await service.notices('owner');
    expect([cursor, notices]).toEqual([10, []]);

    cafe.notices.push(answered(10));
    vi.setSystemTime(12_000);
    shop.notices.push(answered(11), answered(12));
    const next = await service.notices('owner', cursor);
    expect(next.notices.map(({ project, at }) => [project.name, at])).toEqual([
      ['Cafe', 10],
      ['Shop', 11],
    ]);
    vi.setSystemTime(13_000);
    const last = await service.notices('owner', next.cursor);
    expect(last.notices).toMatchObject([{ project: { name: 'Shop' }, workspace: 'apps', at: 12 }]);
    expect((await service.notices('owner', last.cursor)).notices).toEqual([]);
  });

  it('두 프로젝트의 같은 요청에서 한꺼번에 생긴 일도 서로 다른 일이에요', async () => {
    const same = { count: 0, notices: [answered(9)] };
    const { notices } = await gathering({ Shop: same, Cafe: same }).notices('owner', 9);
    expect(new Set(notices.map(({ id }) => id)).size).toBe(2);
  });

  it('프로젝트가 여럿인 워크스페이스의 알림에만 프로젝트의 이름을 함께 적어요', async () => {
    const quiet = { count: 0, notices: [answered(9)] };
    const { notices } = await gathering({ Cafe: quiet, Tool: quiet }).notices('owner', 9);
    expect(notices.map(({ subtitle }) => subtitle)).toEqual(['Cafe', undefined]);
  });

  it('내가 결정할 차례인 것을 워크스페이스마다 세요', async () => {
    const count = (count: number): Waiting => ({ count, notices: [] });
    const service = gathering({ Shop: count(2), Cafe: count(1) });
    expect((await service.notices('owner')).workspaces).toEqual([
      { id: 'apps', waiting: 3 },
      { id: 'lab', waiting: 0 },
    ]);
  });

  it('한 프로젝트를 읽지 못해도 나머지를 내놓고, 무엇이 빠졌는지 알려요', async () => {
    const quiet = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const broken = new Error('파일이 깨졌어요');
    const service = gathering({ Shop: broken, Cafe: [waiting('a', 1)] });
    const problem = '읽지 못한 프로젝트가 있어요: Shop';
    expect(await service.tasks('apps', 'owner')).toMatchObject({ mine: [{ id: 'a' }], problem });
    expect(await service.workCount()).toBe(1);
    const { problem: told } = await gathering({ Shop: broken }).notices('owner');
    expect(told).toBe(problem);
    expect((await gathering({}).notices('owner')).problem).toBeUndefined();
    quiet.mockRestore();
  });

  it('내게 보이지 않는 워크스페이스는 없는 것으로 답해요', async () => {
    await expect(gathering({}).tasks('none', 'owner')).rejects.toThrow(NotFoundException);
    await expect(gathering({}).works('none', 'owner')).rejects.toThrow(NotFoundException);
  });
});

import { founded, MANAGER, projectIn } from '../../../test/base.js';
import type { Project } from '../directory/entities/directory.entity.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteRunnerRepository } from '../../infrastructure/sqlite/sqlite-runner.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import type { Turn, TurnReport } from '../../runner/runner.contract.js';
import { ONLINE_MILLISECONDS } from './constants/runner.constant.js';
import { LostCall } from './interfaces/mac.interface.js';
import { RunnerHub } from './runner.hub.js';

const RUNNER = { person: MANAGER, id: 'mac', name: '작업실 Mac' };
const OPENED: TurnReport['projects'] = [{ id: 'shop', copies: [] }];
const CHECK = { request: '0123abcd' };

let teams: SqliteTeamRepository;
let accounts: SqliteAccountRepository;
let directory: SqliteDirectoryRepository;
let shop: Project;
let hub: RunnerHub;
let runners: SqliteRunnerRepository;
/** 이은 Mac이 바뀌었다고 알린 프로젝트예요. */
let changed: string[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const database = new SharedDatabase(':memory:');
  shop = projectIn(database, founded(database).id, 'Shop', 'shop');
  teams = new SqliteTeamRepository(database);
  accounts = new SqliteAccountRepository(database);
  accounts.addSession({ hash: 'session', person: MANAGER, expiresAt: Infinity });
  runners = new SqliteRunnerRepository(database);
  hub = new RunnerHub(runners);
  hub.admit(RUNNER, { token: 'token', session: 'session' });
  directory = new SqliteDirectoryRepository(database);
  directory.keepProject({ ...shop, runner: RUNNER });
  changed = [];
  hub.changes.subscribe((project) => changed.push(project));
});
afterEach(() => {
  hub.end();
  vi.useRealTimers();
});

const turn = (
  projects = OPENED,
  holding: string[] = [],
  holds = false,
): Promise<Pick<Turn, 'start' | 'stop'>> => hub.turn(RUNNER, { projects, holding }, holds);

describe('Mac에 시킬 일', () => {
  it('앱의 폴더를 열지 않은 Mac에는 시키지 않고, 기다릴 수 없는 일은 까닭을 바로 알려요', async () => {
    await turn([]);
    const unopened = expect.stringContaining('앱 폴더가 연결돼 있지 않아요.');
    expect(hub.linked('shop')).toMatchObject({ online: true, problem: unopened });
    expect(hub.away('shop')).toEqual(unopened);
    await expect(hub.call('shop', 'flags.read', {})).rejects.toThrow('앱 폴더가 연결돼 있지 않아요.');
    const checking = hub.call('shop', 'workspace.check', CHECK);
    expect((await turn([])).start).toEqual([]);
    const [{ id }] = (await turn()).start;
    hub.report(RUNNER, id, { from: 0, told: [], end: { answer: { problem: '빌드가 깨졌어요' } } });
    await expect(checking).resolves.toEqual({ problem: '빌드가 깨졌어요' });
  });

  it('맡았다고 알릴 때까지 같은 일을 다시 시켜요', async () => {
    await turn();
    void hub.call('shop', 'workspace.check', CHECK).catch(() => {});
    const { start } = await turn();
    expect(start).toMatchObject([{ kind: 'workspace.check', ask: CHECK }]);
    expect((await turn()).start).toEqual(start);
    expect((await turn(OPENED, [start[0].id])).start).toEqual([]);
  });

  it('할 일이 생기면 붙잡아 둔 물음에 바로 답하고, 다시 물었으면 나중 물음에만 답해요', async () => {
    const [first, second] = [turn(OPENED, [], true), turn(OPENED, [], true)];
    void hub.call('shop', 'workspace.check', CHECK).catch(() => {});
    expect(await first).toEqual({ start: [], stop: [] });
    expect((await second).start).toMatchObject([{ kind: 'workspace.check' }]);
  });

  it('다른 Mac에 이으면 앞의 Mac이 맡은 일은 켜져 있어도 놓친 것으로 끝내고, 그 Mac은 멈추게 해요', async () => {
    await turn();
    const replying = hub.call('shop', 'workspace.check', CHECK);
    const [{ id }] = (await turn()).start;
    await turn(OPENED, [id]);
    const other = { ...RUNNER, id: 'other' };
    hub.admit(other, { token: 'other', session: 'session' });
    await hub.turn(other, { projects: OPENED, holding: [] }, false);
    directory.keepProject({ ...shop, runner: other });
    hub.relinked('shop');
    await expect(replying).rejects.toThrow(LostCall);
    expect((await turn(OPENED, [id])).stop).toEqual([id]);
  });

  it('다른 Mac에 이으면 아직 아무도 맡지 않은 일을 그 Mac이 붙잡아 둔 물음에 바로 넘겨요', async () => {
    const other = { ...RUNNER, id: 'other' };
    hub.admit(other, { token: 'other', session: 'session' });
    const holding = hub.turn(other, { projects: OPENED, holding: [] }, true);
    void hub.call('shop', 'workspace.check', CHECK).catch(() => {});
    directory.keepProject({ ...shop, runner: other });
    hub.relinked('shop');
    expect((await holding).start).toMatchObject([{ kind: 'workspace.check' }]);
  });

  it('켜지고 꺼지거나 일하지 못하는 까닭이 달라질 때만 알리고, 로그아웃한 Mac도 꺼졌다고 알려요', async () => {
    await turn();
    await turn();
    expect(changed).toEqual(['shop']);
    await turn([{ ...OPENED[0], problem: '스캐너가 멈췄어요' }]);
    expect(changed).toHaveLength(2);
    vi.advanceTimersByTime(ONLINE_MILLISECONDS);
    expect(changed).toHaveLength(3);
    expect(hub.linked('shop')).toMatchObject({ online: false });

    hub.admit(RUNNER, { token: 'new', session: 'session' });
    await turn();
    expect(changed).toHaveLength(4);
    const reading = hub.call('shop', 'flags.read', {});
    accounts.removeSession('session');
    vi.advanceTimersByTime(ONLINE_MILLISECONDS);
    await expect(reading).rejects.toThrow('연결한 Mac의 Nod가 꺼져 있거나 로그아웃돼 있어요.');
    expect(changed).toHaveLength(5);
  });
});

describe('GitHub에 있는 앱에서 사람마다 시킬 일', () => {
  const HERS = { person: 'minji', id: 'mac', name: '민지의 Mac' };
  const [mine, hers] = [RUNNER, HERS].map((runner) => ({
    turn: (repository: string | null = 'team/shop') =>
      hub.turn(runner, { projects: [{ id: 'shop', copies: [], repository }], holding: [] }, false),
  }));

  beforeEach(() => {
    accounts.add({ id: 'minji', name: '민지' });
    accounts.addSession({ hash: 'hers', person: 'minji', expiresAt: Infinity });
    const team = teams.latest('shop');
    const minji = { id: 'minji', name: '민지', roles: [], manages: false };
    teams.add('shop', { ...team, members: [...team.members, minji] }, MANAGER);
    hub.admit(HERS, { token: 'hers', session: 'hers' });
    directory.keepProject({ ...shop, runner: RUNNER, repository: 'team/shop' });
  });

  it('시킨 사람의 Mac에만 시키고, 시킨 사람이 없는 일은 프로젝트의 Mac에 시켜요', async () => {
    runners.join('shop', HERS);
    void hub.call('shop', 'workspace.check', CHECK, { person: 'minji' }).catch(() => {});
    void hub.call('shop', 'workspace.unseen', { ...CHECK, rules: [] }, { person: MANAGER }).catch(() => {});
    void hub.call('shop', 'workspace.made', CHECK).catch(() => {});
    const kinds = ({ start }: Pick<Turn, 'start'>): string[] => start.map(({ kind }) => kind);
    expect(kinds(await hers.turn())).toEqual(['workspace.check']);
    expect(kinds(await mine.turn())).toEqual(['workspace.unseen', 'workspace.made']);
  });

  it('자기 Mac을 잇지 않은 사람의 일은 다른 사람의 Mac이 대신하지 않아요', async () => {
    await mine.turn();
    const unjoined = '이 작업을 요청한 사람의 Mac이 프로젝트에 연결돼 있지 않아요.';
    expect(hub.away('shop', 'minji')).toContain(unjoined);
    await expect(hub.call('shop', 'flags.read', {}, { person: 'minji' })).rejects.toThrow(unjoined);
    directory.keepProject({ ...shop, runner: RUNNER });
    expect(hub.away('shop', 'minji')).toBeUndefined();
  });

  it('다른 저장소의 폴더를 이은 Mac에는 시키지 않아요', async () => {
    runners.join('shop', HERS);
    for (const other of ['minji/shop', null]) {
      await hers.turn(other);
      expect(hub.away('shop', 'minji')).toContain('이 프로젝트의 GitHub 저장소가 아니에요.');
    }
    await hers.turn();
    expect(hub.away('shop', 'minji')).toBeUndefined();
  });
});

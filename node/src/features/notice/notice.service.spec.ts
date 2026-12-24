import { BadRequestException } from '@nestjs/common';
import { founded, MANAGER, projectIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { Place } from '../../place.js';
import type { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { ReleaseEnd } from '../release/interfaces/release-response.interface.js';
import type { ReleaseService } from '../release/release.service.js';
import type { RequestChatRepository } from '../request-chat/interfaces/request-chat-repository.interface.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { TaskResponse } from '../task/interfaces/task-response.interface.js';
import type { TaskService } from '../task/task.service.js';
import type { TeamService } from '../team/team.service.js';
import { NoticeService } from './notice.service.js';

const stub = <Service>(service: object): Service => service as Service;

let mutes: SqliteMuteRepository;
beforeEach(() => {
  const database = new SharedDatabase(':memory:');
  const { id: workspace } = founded(database);
  for (const id of ['shop', 'cafe']) projectIn(database, workspace, id, id);
  mutes = new SqliteMuteRepository(database);
});

/** 요청 하나에서 에이전트가 답을 마치거나 멈춘 때와 올라온 결정이 이럴 때의 알림이에요. */
function noticing({
  participants = [MANAGER],
  answered,
  chatStopped,
  prdStopped,
  tasks = [],
  ends = [],
  joined = 0,
  project = 'shop',
}: {
  participants?: string[];
  answered?: number;
  chatStopped?: number;
  prdStopped?: number;
  tasks?: Partial<TaskResponse>[];
  ends?: ReleaseEnd[];
  joined?: number;
  project?: string;
}): NoticeService {
  const members = [
    { id: MANAGER, manages: true },
    { id: 'minji', manages: false },
  ];
  return new NoticeService(
    stub<FeatureRequestService>({
      list: () => [{ id: 'a', label: '공유', participants }],
      find: (id: string) => ({ participants: id === 'a' ? participants : ['minji'] }),
    }),
    stub<ReleaseService>({ ends: () => ends }),
    stub<RequestChatRepository>({ answeredAt: () => answered }),
    stub<RequestChatService>({ stoppedAt: () => chatStopped }),
    stub<RequestPrdService>({ stoppedAt: () => prdStopped }),
    stub<TaskService>({ list: () => tasks }),
    stub<TeamService>({ find: () => ({ me: MANAGER, members }), joinedAt: () => joined }),
    mutes,
    new Place(project, 'maker', '/home'),
  );
}
const TASK = { requestId: 'a', label: '공유', createdAt: 3, votes: [] };

describe('알릴 일', () => {
  afterEach(() => void vi.useRealTimers());

  it('내가 결정할 것만 올라온 때와 함께 알려요', () => {
    const tasks = [
      { ...TASK, id: 'mine', mine: true },
      { ...TASK, id: 'other', mine: false },
    ];
    const notice = { kind: 'task', requestId: 'a', taskId: 'mine', title: '공유', at: 3 };
    expect(noticing({ tasks }).find()).toEqual({
      count: 1,
      notices: [{ ...notice, body: '결정할 일이 올라왔어요.' }],
    });
  });

  it('내가 참여한 기능이 나가거나 멈추면 배포마다 한 번 알려요', () => {
    const ends = [
      { version: '1.0.0', at: 3, requests: ['theirs', 'a', 'a'] },
      { version: '1.1.0', at: 4, problem: '반려됐어요', requests: ['a'] },
      { version: '1.2.0', at: 5, requests: ['theirs'] },
    ];
    expect(noticing({ ends }).find().notices).toEqual([
      { kind: 'released', requestId: 'a', title: '버전 1.0.0', body: 'App Store에 나갔어요.', at: 3 },
      {
        kind: 'release-stopped',
        requestId: 'a',
        title: '버전 1.1.0',
        body: '배포가 멈췄어요. 까닭을 보고 다시 제출해야 해요.',
        at: 4,
      },
    ]);
  });

  it('AI가 답을 마치거나 멈추면 그때와 함께 알려요', () => {
    const { notices } = noticing({ answered: 1, chatStopped: 2, prdStopped: 3 }).find();
    expect(notices).toMatchObject([
      { kind: 'answered', requestId: 'a', title: '공유', body: 'AI가 답했어요.', at: 1 },
      { kind: 'chat-stopped', at: 2 },
      { kind: 'prd-stopped', at: 3 },
    ]);
    expect(noticing({}).find().notices).toEqual([]);
  });

  it('남의 PRD에서 나눈 대화는 알리지 않고, 참여자가 모두 나갔으면 이어받은 관리자에게 알려요', () => {
    expect(noticing({ participants: ['minji'], answered: 1 }).find().notices).toEqual([]);
    expect(noticing({ participants: ['gone'], answered: 1 }).find().notices).toHaveLength(1);
  });

  it('프로젝트에 들어오기 전에 생긴 일은 알리지 않아요', () => {
    const { count, notices } = noticing({
      joined: 2,
      answered: 1,
      chatStopped: 2,
      tasks: [{ ...TASK, id: 'mine', mine: true, createdAt: 1 }],
    }).find();
    expect(count).toBe(1);
    expect(notices).toMatchObject([{ kind: 'chat-stopped' }]);
  });

  it('끄면 알리지 않아도 결정할 차례인 것은 그대로 세고, 켜면 그 뒤에 생긴 일부터 다시 알려요', () => {
    vi.useFakeTimers({ now: 4000 });
    const tasks = [{ ...TASK, id: 'mine', mine: true }];
    const service = noticing({ answered: 4, tasks });
    service.mute({ muted: false });
    expect(service.find().notices).toHaveLength(2);
    service.mute({ muted: true });
    service.mute({ muted: true });
    expect(service.find()).toEqual({ count: 1, notices: [] });
    expect(noticing({ answered: 4, tasks, project: 'cafe' }).find().notices).toHaveLength(2);
    service.mute({ muted: false });
    vi.setSystemTime(5000);
    service.mute({ muted: false });
    expect(service.find()).toMatchObject({ count: 1, notices: [{ kind: 'answered' }] });
    expect(() => service.mute({})).toThrow(BadRequestException);
  });
});

import { ALL_ON, MANAGER } from '../../../test/base.js';
import { Place } from '../../place.js';
import type { FeatureRequest } from '../feature-request/entities/feature-request.entity.js';
import type { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { ReleaseService } from '../release/release.service.js';
import type { RequestBuildService } from '../request-build/request-build.service.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import type { RequestDeployService } from '../request-deploy/request-deploy.service.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { TaskService } from '../task/task.service.js';
import type { TeamService } from '../team/team.service.js';
import type { RequestStatusResponse, StatusGroup } from './interfaces/request-status-response.interface.js';
import { RequestStatusService } from './request-status.service.js';

const stub = <Service>(service: object): Service => service as Service;

interface Facts {
  request?: Partial<FeatureRequest>;
  chat?: object;
  prd?: object;
  stage?: string;
  build?: object;
  release?: object;
}

/** 요청마다 흩어진 상태가 이럴 때 목록에서 묶어 보여 줄 모습이에요. 나는 `owner`예요. */
function grouped(facts: Record<string, Facts>): StatusGroup[] {
  const members = [
    { id: MANAGER, name: '나', roles: [] },
    { id: 'minji', name: '민지', roles: [] },
  ];
  const requests = Object.entries(facts).map(([id, { request }]) => ({
    id,
    label: id,
    author: MANAGER,
    participants: [MANAGER],
    direct: false,
    ...request,
  }));
  return new RequestStatusService(
    stub<FeatureRequestService>({ list: () => requests }),
    stub<ReleaseService>({
      requests: () => new Map(Object.entries(facts).map(([id, { release }]) => [id, release])),
    }),
    stub<RequestBuildService>({ find: (id: string) => ({ state: 'none', ...facts[id].build }) }),
    stub<RequestChatService>({ find: (id: string) => ({ state: 'ready', ...facts[id].chat }) }),
    stub<RequestDeployService>({ find: () => ({}) }),
    stub<RequestPrdService>({ find: (id: string) => ({ left: [], waiting: [], ...facts[id].prd }) }),
    stub<TaskService>({ prdStage: (id: string) => facts[id].stage ?? 'drafting' }),
    stub<TeamService>({ find: () => ({ me: MANAGER, members }) }),
    new Place('shop', 'maker', '/data/projects/shop'),
    ALL_ON,
  ).groups();
}
const told = (facts: Record<string, Facts>): RequestStatusResponse[] =>
  grouped(facts).flatMap(({ requests }) => requests);
const kinds = ({ actions }: RequestStatusResponse): string[] => actions.map(({ kind }) => kind);

describe('요청의 상태', () => {
  it('사람이 볼 것부터 묶고, 확정한 뒤에는 구현의 상태를 따라가요', () => {
    const shown = grouped({
      merged: { stage: 'settled', build: { state: 'merged' } },
      drafting: {},
      deciding: { stage: 'deciding' },
      asking: { stage: 'settled', build: { state: 'asking', problem: '답을 기다려요' } },
      built: { stage: 'settled', build: { state: 'built', held: '보고 합쳐요' } },
    });
    expect(
      shown.map(({ label, requests: [{ phase, phaseLabel, note }] }) => [
        label,
        phase,
        phaseLabel,
        note?.tone,
      ]),
    ).toEqual([
      ['확인하고 합칠 것', 'built', '합치기 전', 'waiting'],
      ['구현', 'asking', '결정 필요', 'waiting'],
      ['확정 대기', 'deciding', '확정 대기', 'waiting'],
      ['PRD 작성 중', 'drafting', 'PRD 작성 중', 'waiting'],
      ['합침', 'merged', '합침', undefined],
    ]);
  });

  it('빈 묶음은 빼고, 묶음 안의 차례는 그대로 둬요', () => {
    const shown = grouped({
      stopped: { stage: 'settled', build: { state: 'stopped' } },
      drafting: {},
      building: { stage: 'settled', build: { state: 'building' } },
    });
    expect(shown.map(({ label, requests }) => [label, requests.map(({ id }) => id)])).toEqual([
      ['구현', ['stopped', 'building']],
      ['PRD 작성 중', ['drafting']],
    ]);
  });

  it('취소하는 동안 목록에서 줄이 뛰지 않게, 취소를 마치면 갈 묶음에 둬요', () => {
    const canceling = (cancelingMerge: boolean): Facts => ({
      stage: 'settled',
      build: { state: 'canceling', cancelingMerge },
    });
    const shown = grouped({ build: canceling(false), merge: canceling(true) });
    expect(shown.map(({ label, requests: [{ id, phase }] }) => [label, id, phase])).toEqual([
      ['확인하고 합칠 것', 'merge', 'canceling'],
      ['구현', 'build', 'canceling'],
    ]);
  });

  it('지금 하고 있는 일을 멈춘 까닭이나 남은 것보다 먼저 알려요', () => {
    const problem = '멈췄어요';
    const notes = told({
      reply: { chat: { replyingSince: 3 }, prd: { problem, left: ['왜'] } },
      prd: { chat: { writingPrdSince: 4 }, prd: { left: ['왜'] } },
      stopped: { chat: { state: 'stopped', problem } },
      building: { stage: 'settled', build: { state: 'building', doing: { text: '검사해요' }, startedAt: 5 } },
      unwritten: { prd: { problem, left: ['왜'] } },
      left: { prd: { left: ['왜'], waiting: ['돈을 받나요?'] } },
    }).map(({ id, note }) => [id, note]);
    expect(Object.fromEntries(notes)).toEqual({
      reply: { tone: 'busy', text: 'AI가 답하고 있어요.', since: 3 },
      prd: { tone: 'busy', text: 'AI가 대화를 PRD에 반영하고 있어요.', since: 4 },
      stopped: { tone: 'stuck', text: problem },
      building: { tone: 'busy', text: '검사해요', since: 5 },
      unwritten: { tone: 'stuck', text: problem },
      left: { tone: 'waiting', text: '정할 것이 2개 남았어요.' },
    });
  });

  it('첫 답을 받지 못했으면 남은 것을 세지 않고 멈춘 까닭을 알려요', () => {
    const problem = 'Mac이 꺼져 있어요';
    const [failed, lost] = told({
      failed: { chat: { state: 'new', problem } },
      lost: { chat: { state: 'new' } },
    });
    expect(failed.note).toEqual({ tone: 'stuck', text: problem });
    expect(lost.note).toEqual({ tone: 'stuck', text: 'AI의 답변이 중간에 끊겼어요.' });
  });

  it.each([
    ['대화', { chat: { state: 'stopped', problem: '멈췄어요' } }],
    ['PRD 정리', { prd: { state: 'stopped', problem: '멈췄어요' } }],
  ])(
    '멈춘 %s는 PRD를 확정할 때까지만 알리고, 그 뒤에는 구현과 배포가 어디까지 왔는지 알려요',
    (_, stopped) => {
      const settled = { ...stopped, stage: 'settled' };
      const merged = { state: 'merged' };
      const notes = told({
        deciding: { ...stopped, stage: 'deciding' },
        building: { ...settled, build: { state: 'building', doing: { text: '검사해요' }, startedAt: 5 } },
        built: { ...settled, build: { state: 'built', held: '보고 합쳐요' } },
        merged: { ...settled, build: merged },
        releasing: { ...settled, build: merged, release: { text: '심사 중', since: 7 } },
      }).map(({ id, note }) => [id, note]);
      expect(Object.fromEntries(notes)).toEqual({
        deciding: { tone: 'stuck', text: '멈췄어요' },
        building: { tone: 'busy', text: '검사해요', since: 5 },
        built: { tone: 'waiting', text: '보고 합쳐요' },
        merged: undefined,
        releasing: { tone: 'busy', text: '심사 중', since: 7 },
      });
    },
  );

  it('할 수 있는 일을 차례대로, 막혀 있으면 까닭과 함께 내놓아요', () => {
    const [mine] = told({ a: { stage: 'settled', prd: { prd: {} }, build: { state: 'built' } } });
    expect(kinds(mine)).toEqual(['merge', 'edit', 'deploy', 'remove']);

    const request = { author: 'minji', participants: ['minji'], direct: true };
    const [theirs] = told({ a: { request } });
    expect(theirs).toMatchObject({ author: '민지', participants: ['민지'], mine: false, joined: false });
    expect(kinds(theirs)).toEqual(['join', 'deploy', 'remove']);
    expect(theirs.actions.at(-1)!.blocked).toBe('민지 님만 PRD를 지울 수 있어요.');

    const locked = '참여자만 구현을 시작하고 합칠 수 있어요.';
    const [making] = told({
      a: { request, stage: 'settled', build: { state: 'building', cancelable: true, locked } },
    });
    expect(making.actions[0]).toEqual({ kind: 'cancel', blocked: locked });
  });

  it('합친 요청은 배포를 누르거나 기다리는 것에서 빼고, 배포가 어디까지 왔는지 알려요', () => {
    const facts = (release: object): Facts => ({ stage: 'settled', build: { state: 'merged' }, release });
    const [offered, queued, reviewing, stuck] = told({
      offered: facts({ offered: true, blocked: '배포를 설정해요' }),
      queued: facts({ queued: true, text: '기다려요' }),
      reviewing: facts({ text: '심사 중', since: 7 }),
      stuck: facts({ text: '반려됐어요', stuck: true, since: 7 }),
    });
    expect(offered.actions[0]).toEqual({ kind: 'release', blocked: '배포를 설정해요' });
    expect(queued.actions[0]).toEqual({ kind: 'withdraw' });
    expect(kinds(reviewing)).toEqual(['deploy', 'remove']);
    expect([offered, queued, reviewing, stuck].map(({ note }) => note)).toEqual([
      undefined,
      { tone: 'waiting', text: '기다려요' },
      { tone: 'busy', text: '심사 중', since: 7 },
      { tone: 'stuck', text: '반려됐어요' },
    ]);
  });
});

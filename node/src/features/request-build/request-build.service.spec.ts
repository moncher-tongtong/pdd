import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Subject } from 'rxjs';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteRequestBuildRepository } from '../../infrastructure/sqlite/sqlite-request-build.repository.js';
import { SqliteRequestPrdRepository } from '../../infrastructure/sqlite/sqlite-request-prd.repository.js';
import { acting, actor } from '../account/account.service.js';
import type { AgentId } from '../agent/entities/agent.entity.js';
import type { CodeStructureService } from '../code-structure/code-structure.service.js';
import type { CodeStructure } from '../code-structure/entities/code-structure.entity.js';
import { choosing, FROM_IDEA, MANAGER, NO_MAC } from '../../../test/base.js';
import { isSamePlan } from '../../utils/server-plan.util.js';
import type { ServerPlan } from '../../utils/server-plan.util.js';
import { Place } from '../../place.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import type { ProductDefinition } from '../product-definition/entities/product-definition.entity.js';
import type { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { BuildAsk, Prd } from '../request-prd/entities/request-prd.entity.js';
import { LostCall } from '../runner/interfaces/mac.interface.js';
import type { LinkedMac } from '../runner/interfaces/mac.interface.js';
import type {
  BuildDecision,
  BuildQuestion,
  BuildTaskKind,
  PrdStage,
  Task,
} from '../task/entities/task.entity.js';
import type { TeamService } from '../team/team.service.js';
import type { TaskService } from '../task/task.service.js';
import type { BuildStep } from './entities/request-build.entity.js';
import type { MappedCopy, PullText } from './interfaces/app-workspace.interface.js';
import type { BuildAgent, BuildTurn } from './interfaces/build-agent.interface.js';
import { RequestBuildService } from './request-build.service.js';

const PRD = {
  rules: [{ id: 'one-friend', text: '한 번에 한 명에게 보내요.', check: 'test' }],
  events: ['친구에게 보내기'],
  asks: [] as Prd['asks'],
  excluded: [] as string[],
  decided: [] as Prd['decided'],
} as Prd;
const SEEN: Prd = {
  ...PRD,
  rules: [...PRD.rules, { id: 'near-photo', text: '버튼이 사진 옆에 보여요.', check: 'screen' }],
};
const TEST = 'ShareTests/한 명에게만 보내요';
const ASK = { question: '돈을 받나요?', why: '값이 없어요.', suggestion: '무료요.' };
const MADE = { counted: [{ event: '친구에게 보내기', key: 'photo_sent' }] };
const STRUCTURE: CodeStructure = {
  nodes: [],
  links: [],
  tests: [TEST],
  events: [{ name: 'photoSent', key: 'photo_sent', uses: [{ file: 'Share.swift', line: 1 }] }],
  results: { ranAt: 1, outcomes: { [TEST]: 'passed' } },
};
/** 규칙이 모두 적힌 맵이에요. 확인할 규칙보다 많아도 돼요. */
const DEFINITION = {
  rules: [
    { id: 'one-friend', targets: [], text: '한 번에 한 명에게 보내요.', tests: [TEST] },
    { id: 'near-photo', targets: [], text: '버튼이 사진 옆에 보여요.' },
  ],
} as unknown as ProductDefinition;
const PASSED: MappedCopy = { definition: DEFINITION, structure: STRUCTURE };

let root: string;
let database: ProjectDatabase;
let prds: SqliteRequestPrdRepository;
let settled: Subject<string>;
let resumed: Subject<BuildDecision>;
/** 요청마다 기다리는 구현의 결정이에요. */
let waiting: Map<string, Partial<Task>>;
/** 이 요청에서 맡은 역할이 확정한 서버 구성이에요. */
let confirmed: ServerPlan | undefined;
/** 사본에 적힌 서버 구성이에요. */
let hosting: string | null | undefined;
let stage: PrdStage;
let builds: RequestBuildService;
/** 맵에 반영한 것이에요. */
let mapped: unknown[];
/** 에이전트에게 시킨 것과 그 답을 정하는 함수예요. */
let turns: {
  agent: AgentId;
  turn: BuildTurn;
  step: (step: Omit<BuildStep, 'at'>) => void;
  finish: (outcome: unknown) => void;
}[];
/** 앱의 검사가 차례로 내놓거나 던질 것이에요. 다 쓰면 통과해요. */
let checks: ({ problem: string } | MappedCopy | LostCall)[];
/** 앱의 검사가 끊을 때까지 끝나지 않는지예요. */
let isCheckStuck: boolean;
/** 이미지가 없는 규칙을 차례로 내놓을 것이에요. 다 쓰면 모두 있어요. */
let unseen: string[][];
/** `main`에 합칠 때마다 차례로 일어날 일이고, 답은 합친 `main`의 커밋이에요. 다 쓰면 합쳐져요. */
let merges: (() => string | null)[];
/** 에이전트가 차례로 고친, 고칠 수 없는 파일이에요. 다 쓰면 고친 것이 없어요. */
let restores: string[][];
/** 사본을 열 때마다 차례로 나올, `main`과 부딪힌 파일이에요. 다 쓰면 부딪히지 않아요. */
let clashes: string[][];
/** 이미지를 하나 달라고 할 때마다 차례로 내놓을 것이에요. 다 쓰면 `png`예요. `null`이면 끊을 때까지 끝나지 않아요. */
let shots: (string | null)[];
/** 사본을 연 요청과, 거기서 만들 에이전트와, 합치기만 하면 되는 커밋이에요. */
let opened: string[];
/** PR에 적은 글이에요. */
let proposed: PullText[];
/** 지금 고른 에이전트예요. */
let chosen: AgentId;
/** 고른 에이전트에게 일을 맡길 수 없는 까닭이에요. */
let refusal: string | undefined;
/** 운영자가 꺼 둔 까닭이에요. */
let off: string | undefined;
/** 사본이 남아 있는지예요. 지우면 바뀐 파일도 찍은 화면도 사본에서는 볼 수 없어요. */
let hasCopies: boolean;
let changed: string;
/** 이은 Mac에 지금 일을 시킬 수 없는 까닭이에요. */
let away: string | undefined;
/** 사람마다 이은 Mac이에요. 프로젝트의 Mac은 `PROJECT`에 있어요. */
let macs: Record<string, LinkedMac>;
/** 앱이 GitHub에 있는지예요. 없으면 모두 프로젝트의 Mac에서 해요. */
let isOnGitHub: boolean;
/** 이은 Mac이 바뀐 프로젝트예요. */
let changes: Subject<string>;
/** Mac에서 하던 일을 놓치게 해요. */
let lost: Subject<void>;
/** 사본을 열 때마다 시킨 사람이에요. */
let askers: (string | undefined)[];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-build-'));
  database = new ProjectDatabase(join(root, 'pdd.db'));
  prds = new SqliteRequestPrdRepository(database);
  stage = 'settled';
  waiting = new Map();
  confirmed = undefined;
  hosting = undefined;
  hasCopies = true;
  changed = 'Hello.swift';
  away = undefined;
  macs = {};
  isOnGitHub = true;
  changes = new Subject();
  lost = new Subject();
  askers = [];
  turns = [];
  checks = [];
  isCheckStuck = false;
  unseen = [];
  merges = [];
  restores = [];
  clashes = [];
  shots = [];
  opened = [];
  proposed = [];
  chosen = 'claude';
  refusal = undefined;
  off = undefined;
  mapped = [];
  for (const id of ['a', 'b', 'c']) {
    const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
    requests.open({ id, label: id, idea: '보내고 싶어요.', ...FROM_IDEA });
    prds.add(id, PRD);
  }
  builds = started();
});
afterEach(() => rmSync(root, { recursive: true }));

function started(): RequestBuildService {
  settled = new Subject();
  resumed = new Subject();
  const service = new RequestBuildService(
    new SqliteRequestBuildRepository(database),
    new FeatureRequestService(new SqliteFeatureRequestRepository(database)),
    prds,
    {
      settled,
      resumed,
      prdStage: () => stage,
      askFromBuild: (id: string, ask: BuildAsk) => answered(id, ask),
      askToResume: (id: string, question: BuildQuestion) => {
        waiting.set(id, question);
        return { id };
      },
      isConfirmed: (_id: string, plan: ServerPlan) => !!confirmed && isSamePlan(confirmed, plan),
      decide,
    } as unknown as TaskService,
    {
      find: () => ({ members: MEMBERS, me: actor() }),
      team: () => ({ members: MEMBERS, policies: [] }),
    } as unknown as TeamService,
    { receive: (value: unknown) => mapped.push(value) } as unknown as ProductDefinitionService,
    { receive: (value: unknown) => mapped.push(value) } as unknown as CodeStructureService,
    {
      of: (person) => ({
        open: async ({ request, agent, checked }) => {
          askers.push(person);
          opened.push([agent, request, checked].filter(Boolean).join(' '));
          return clashes.shift() ?? [];
        },
        restore: async () => restores.shift() ?? [],
        commit: async () => {},
        check: async (_id, signal) => {
          if (isCheckStuck) return cut(signal);
          const result = checks.shift() ?? PASSED;
          if (result instanceof LostCall) throw result;
          return 'problem' in result ? result : { ...result, hosting };
        },
        unseen: async () => unseen.shift() ?? [],
        made: async (id) => ({
          range: { base: 'main', head: id },
          files: hasCopies
            ? [
                { path: `Server/main..${id}`, kind: 'modified', added: 1, removed: 0, patch: '+새 줄' },
                { path: changed, kind: 'modified', added: 2, removed: 3, patch: '-옛 줄' },
              ]
            : [],
        }),
        shot: async (_id, _rule, signal) => {
          const image = shots.shift();
          if (image === null) return cut(signal);
          return hasCopies ? btoa(image ?? 'png') : null;
        },
        map: async (id) => ({ definition: id, structure: STRUCTURE, hosting }),
        propose: async (_id, checked, text) => {
          proposed.push(text);
          if (!isOnGitHub) return null;
          return `https://github.com/t/app/pull/${checked.length}`;
        },
        merge: async (_id, checked) => (merges.shift() ?? (() => checked))(),
      }),
    },
    choosing((again) => {
      if (refusal && !again) throw new Error(refusal);
      const agent = again ?? chosen;
      return { agent, build: building(agent) };
    }),
    {
      ...NO_MAC,
      changes,
      linked: (_id, person) => macs[isOnGitHub && person ? person : PROJECT],
      away: () => away,
    },
    new Place('shop', 'maker', root),
    { blocked: () => off } as unknown as FeatureSwitchService,
  );
  service.onApplicationBootstrap();
  return service;
}
/** 결정할 일에서 받아들이거나, 고칠 것을 적어 돌려보내요. */
function decide(requestId: string, { note }: { note?: string }): void {
  const { kind, hosting: asked } = waiting.get(requestId)!;
  waiting.delete(requestId);
  if (!note) confirmed = asked?.plan ?? confirmed;
  resumed.next({ requestId, kind: kind as BuildTaskKind, note });
}
const building = (agent: AgentId): BuildAgent => ({
  build: (turn, _schema, step, signal) => {
    const answer = new Promise<{ outcome: unknown; session: string }>((resolve) =>
      turns.push({ agent, turn, step, finish: (outcome) => resolve({ outcome, session: 's' }) }),
    );
    return Promise.race([answer, cut(signal)]);
  },
});
/** 끊으면 던지고 그때까지는 끝나지 않아요. */
const cut = (signal: AbortSignal): Promise<never> =>
  new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('끊었어요.')));
    lost.subscribe(() => reject(new LostCall()));
  });
const PROJECT = 'project';
const MEMBERS = [
  { id: MANAGER, name: '나' },
  { id: 'minji', name: '민지' },
];
/** `owner`의 Mac을 `id`로 이어요. 앞의 Mac에서 하던 일은 놓쳐요. */
function link(owner: string, id: string, online = true): void {
  macs[owner] = { id, person: owner === PROJECT ? MANAGER : owner, name: id, online };
  lost.next();
  changes.next('shop');
}
/** 구현하다 막힌 물음이 붙은 PRD예요. `answer`가 있으면 답도 붙어요. */
const answered = (id: string, ask: BuildAsk, answer?: string): void =>
  prds.add(id, { ...PRD, asks: [{ ...ask, id: 'build-1', fromBuild: true, answer }] });
const state = (id = 'a'): string => builds.find(id).state;
const shot = (rule: string): string => Buffer.from(builds.shot('a', rule)).toString();
/** 에이전트가 `count`번째 일을 받을 때까지 기다려요. */
const asked = (count: number): Promise<void> => vi.waitFor(() => expect(turns).toHaveLength(count));
/** 화면으로 확인할 규칙이 있는 것을 다 만들어서 사람이 보기를 기다리게 해요. */
async function built(before = 0): Promise<void> {
  prds.add('a', SEEN);
  builds.start('a');
  await asked(before + 1);
  turns[before].finish(MADE);
  await vi.waitFor(() => expect(state()).toBe('built'));
}

describe('확정한 PRD 만들기', () => {
  it('만들거나 기다리는 동안과 한 번이라도 합친 뒤에는 만들던 것을 지우지 못해요', async () => {
    builds.start('a');
    builds.start('b');
    for (const id of ['a', 'b']) expect(builds.find(id).kept).toContain('취소한 뒤에 지워 주세요.');
    builds.cancel('b');
    expect(builds.find('b').kept).toBeUndefined();
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
    prds.add('a', SEEN);
    expect(state()).toBe('ready');
    expect(builds.find('a').kept).toContain('이미 main에 합친');
  });

  it('앱의 서버만 바뀌었는지 합칠 때 적어 둬요', async () => {
    for (const [index, [id, path]] of [
      ['a', 'product/map.json'],
      ['b', 'Hello.swift'],
    ].entries()) {
      changed = path;
      builds.start(id);
      await asked(index + 1);
      turns[index].finish(MADE);
      await vi.waitFor(() => expect(state(id)).toBe('merged'));
    }
    expect(new SqliteRequestBuildRepository(database).landed().map(({ serverOnly }) => serverOnly)).toEqual([
      true,
      false,
    ]);
  });

  it('이미 main에 들어가 있던 것이면 검사한 커밋이 아니라 지금의 main을 배포할 커밋으로 적어요', async () => {
    merges = [() => 'later'];
    for (const [index, id] of ['a', 'b'].entries()) {
      builds.start(id);
      await asked(index + 1);
      turns[index].finish(MADE);
      await vi.waitFor(() => expect(state(id)).toBe('merged'));
    }
    const landed = new SqliteRequestBuildRepository(database).landed();
    expect(landed.map(({ head }) => head)).toEqual(['later', 'b']);
  });

  it('참여자가 아니면 만들거나 취소하거나 합치지 못해요', async () => {
    builds.start('b');
    await asked(1);
    acting.run({ member: 'minji' }, () => {
      expect(builds.find('b').locked).toBe('참여자만 구현을 시작하고 합칠 수 있어요.');
      for (const act of [
        () => builds.start('a'),
        () => builds.cancel('b'),
        () => builds.merge('a', { head: 'a' }),
      ])
        expect(act).toThrow(ForbiddenException);
    });
    expect(state('b')).toBe('building');
  });

  it('PRD를 확정하면 바로 만들고, 검사를 통과하면 main에 합쳐 맵에 반영해요', async () => {
    expect(state()).toBe('ready');
    settled.next('a');
    await asked(1);
    turns[0].step({ kind: 'say', text: '테스트를 써요.' });
    turns[0].step({ kind: 'read', text: 'Hello.swift' });
    expect(builds.find('a')).toMatchObject({
      state: 'building',
      doing: { kind: 'read', text: 'Hello.swift' },
      cancelable: true,
    });
    expect(turns[0].turn).toMatchObject({ request: 'a', prd: PRD, policies: [] });
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(mapped).toEqual(['a', STRUCTURE]);
    expect(started().find('a')).toMatchObject({ state: 'merged', cancelable: false });
    expect(started().changes('a')).toMatchObject({
      count: 2,
      added: 3,
      removed: 3,
      files: [{ path: 'Server/main..a' }, { path: 'Hello.swift' }],
    });
  });

  it('셀 행동을 남기는 이벤트가 없거나 코드가 부르지 않으면 고치게 해요', async () => {
    const events = STRUCTURE.events!.map((sent) => ({ ...sent, uses: [] }));
    checks = [PASSED, { ...PASSED, structure: { ...STRUCTURE, events } }];
    builds.start('a');
    await asked(1);
    turns[0].finish({ ...MADE, counted: [] });
    await asked(2);
    expect(turns[1].turn.rework?.problem).toBe('측정할 행동을 기록하는 이벤트가 없어요: 친구에게 보내기');
    turns[1].finish(MADE);
    await asked(3);
    expect(turns[2].turn.rework?.problem).toBe(
      '이벤트(photo_sent)를 기록하는 코드가 없어요: 친구에게 보내기',
    );
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('검사에 걸리거나 규칙을 확인한 테스트가 없으면 까닭을 알려 고치게 하고, 두 번 고쳐도 안 되면 멈춰요', async () => {
    const skipped = { ...STRUCTURE, results: { ranAt: 1, outcomes: { [TEST]: 'skipped' } } };
    checks = [
      { problem: '빌드가 깨졌어요' },
      { ...PASSED, structure: skipped },
      { ...PASSED, definition: { rules: DEFINITION.rules!.map((rule) => ({ ...rule, tests: undefined })) } },
    ];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework).toEqual({ session: 's', problem: '빌드가 깨졌어요' });
    turns[1].finish(MADE);
    await asked(3);
    expect(turns[2].turn.rework?.problem).toBe(`규칙(one-friend)의 테스트가 통과한 기록이 없어요: ${TEST}`);
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    expect(builds.find('a').problem).toBe(
      '기능 맵의 규칙(one-friend)에 확인하는 테스트가 없어요: 한 번에 한 명에게 보내요.',
    );
    expect(builds.steps('a').filter(({ kind }) => kind === 'failed')).toHaveLength(3);
    const { problem } = builds.find('a');
    builds.start('a');
    await asked(4);
    expect(turns[3].turn.rework).toEqual({ problem });
    builds.cancel('a');
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    builds.start('a');
    await asked(5);
    expect(turns[4].turn.rework).toEqual({ problem });
  });

  it('고칠 것이 없는데 취소했으면 이어서 만드는 에이전트에게 취소한 것을 고치라고 하지 않아요', async () => {
    builds.start('a');
    await asked(1);
    builds.cancel('a');
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    builds.start('a');
    await asked(2);
    expect(turns[1].turn.rework).toBeUndefined();
  });

  it('맵에 PRD의 규칙이 그대로 없거나 답이 규격에 맞지 않으면 고치게 해요', async () => {
    const [rule] = DEFINITION.rules!;
    checks = [
      { ...PASSED, definition: { rules: [] } },
      { ...PASSED, definition: { rules: [{ ...rule, text: '여러 명에게 보내요.' }] } },
    ];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework?.problem).toBe(
      '기능 맵에 규칙(one-friend)이 없어요: 한 번에 한 명에게 보내요.',
    );
    turns[1].finish(MADE);
    await asked(3);
    expect(turns[2].turn.rework?.problem).toContain('규칙(one-friend)의 문장이 PRD와 달라요');
    builds.cancel('a');
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    builds.start('a');
    await asked(4);
    turns[3].finish({ ...MADE, ask: { question: '', why: '', suggestion: '' } });
    await asked(5);
    expect(turns[4].turn.rework?.problem).toContain('AI가 보낸 답의 형식이 맞지 않아요.\n$.ask.question');
  });

  it('고칠 수 없는 파일을 고치면 되돌리고, 검사를 통과할 것이라도 다시 고치게 해요', async () => {
    restores = [['mise.toml', 'product/prd/b.json']];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework).toEqual({
      session: 's',
      problem:
        'AI가 고칠 수 없는 파일이라 되돌렸어요. 이 파일은 그대로 두고 구현해요.\nmise.toml\nproduct/prd/b.json',
    });
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('만드는 사이에 다시 고르면 하던 것은 하던 에이전트가 고치고, 다음 요청부터 새 에이전트가 맡아요', async () => {
    checks = [{ problem: '빌드가 깨졌어요' }];
    builds.start('a');
    builds.start('b');
    await asked(1);
    chosen = 'codex';
    turns[0].finish(MADE);
    await asked(2);
    turns[1].finish(MADE);
    await asked(3);
    expect(turns.map(({ agent, turn }) => `${agent} ${turn.request}`)).toEqual([
      'claude a',
      'claude a',
      'codex b',
    ]);
    expect(opened).toEqual(['claude a', 'codex b']);
  });

  it('고른 에이전트에게 맡길 수 없으면 까닭을 남기고 멈추고, 고칠 것이 없는 합치기는 그대로 마쳐요', async () => {
    await built();
    refusal = '다른 에이전트를 골라요.';
    builds.merge('a', { head: 'a' });
    await vi.waitFor(() => expect(state('a')).toBe('merged'));
    builds.start('b');
    await vi.waitFor(() => expect(builds.find('b')).toMatchObject({ state: 'stopped', problem: refusal }));
    expect(waiting.get('b')).toEqual({ kind: 'build', reason: refusal });
  });

  it('PDD의 단계와 에이전트가 한 일, 걸린 것을 이어서 만든 것까지 차례로 남겨요', async () => {
    checks = [{ problem: '빌드가 깨졌어요' }];
    builds.start('a');
    await asked(1);
    turns[0].step({ kind: 'edit', text: 'Hello.swift', detail: '+ 새 줄' });
    turns[0].finish(MADE);
    await asked(2);
    turns[1].finish({ counted: [], ask: ASK });
    await vi.waitFor(() => expect(state()).toBe('asking'));
    answered('a', ASK, '무료요');
    builds = started();
    builds.start('a');
    await asked(3);
    expect(builds.steps('a').map(({ kind, text }) => `${kind} ${text}`)).toEqual([
      'stage 앱 저장소의 작업용 복사본을 준비하고 있어요.',
      'stage AI가 PRD를 보고 구현하고 있어요.',
      'edit Hello.swift',
      'stage 앱을 검사하고 있어요.',
      'failed 빌드가 깨졌어요',
      'stage AI가 코드를 고치고 있어요.',
      'failed AI가 구현하다 막혀서 결정할 일에 질문을 남겼어요: 돈을 받나요?',
      'stage 앱 저장소의 작업용 복사본을 준비하고 있어요.',
      'failed 빌드가 깨졌어요',
      'stage AI가 코드를 고치고 있어요.',
    ]);
    expect(builds.steps('a')[2].detail).toBe('+ 새 줄');
    expect(builds.steps('b')).toEqual([]);
  });

  it('화면으로 확인할 규칙이 보이는 이미지를 남기지 않으면 남기게 해요', async () => {
    prds.add('a', SEEN);
    unseen = [['near-photo']];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework?.problem).toBe('규칙(near-photo)이 보이는 스크린샷이 없어요.');
  });

  it('화면으로 확인할 규칙이 있으면 사람이 보고 합치라고 할 때까지 기다려요', async () => {
    prds.add('a', SEEN);
    builds.start('a');
    await asked(1);
    expect(() => builds.merge('a', { head: 'a' })).toThrow(ConflictException);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('built'));
    expect(builds.find('a')).toEqual({
      state: 'built',
      held: '사람이 화면에서 확인할 규칙이 남아 있어요. 구현 결과를 확인하고 합쳐 주세요.',
      branch: 'request/a',
      pull: 'https://github.com/t/app/pull/1',
      head: 'a',
      cancelable: false,
      toSee: [{ id: 'near-photo', text: '버튼이 사진 옆에 보여요.' }],
    });
    expect(shot('near-photo')).toBe('png');
    expect(() => shot('one-friend')).toThrow(NotFoundException);
    expect(mapped).toEqual([]);
    checks = [{ problem: '이미 통과한 것은 다시 검사하지 않아요' }];
    expect(builds.merge('a', { head: 'a' }).state).toBe('merging');
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(1);
  });

  it('사람이 보기를 기다리는 동안 PRD를 적은 PR을 열어 두고, 합친 뒤에도 어느 PR인지 알려요', async () => {
    await built();
    const pull = 'https://github.com/t/app/pull/1';
    expect(builds.find('a').pull).toBe(pull);
    expect(proposed).toEqual([{ title: 'a', body: expect.stringContaining('버튼이 사진 옆에 보여요.') }]);
    builds.merge('a', { head: 'a' });
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(builds.find('a').pull).toBe(pull);
  });

  it('그사이 main이 바뀌었으면 합친 것을 다시 검사하고, 걸리면 고치게 한 뒤에 합쳐요', async () => {
    merges = [() => null];
    checks = [PASSED, { problem: '충돌했어요' }];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework).toEqual({ problem: '충돌했어요' });
    expect(state()).toBe('merging');
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(opened).toEqual(['claude a', 'claude a a']);
  });

  it('바뀐 main과 부딪힌 파일이 있으면 검사가 통과할 것이라도 풀게 한 뒤에 합쳐요', async () => {
    merges = [() => null];
    clashes = [[], ['README.md']];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework?.problem).toBe(
      '`main`과 충돌한 파일이에요. 양쪽이 하려던 변경을 모두 살려서 해결해요.\nREADME.md',
    );
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('합치지 못하면 까닭을 남기고, 만든 것은 그대로 두어 다시 합칠 수 있어요', async () => {
    merges = [
      () => {
        throw new Error('앱 폴더의 변경과 겹쳐요');
      },
    ];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(builds.find('a').held).toBe('앱 폴더의 변경과 겹쳐요'));
    builds.merge('a', { head: 'a' });
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(1);
  });

  it('막혀서 물으면 답을 기다리고, 답하면 이어서 만들어요', async () => {
    builds.start('a');
    await asked(1);
    turns[0].finish({ counted: [], ask: ASK });
    await vi.waitFor(() =>
      expect(builds.find('a')).toMatchObject({
        state: 'asking',
        problem: '결정할 일에서 이 질문에 답하면 구현을 계속해요: 돈을 받나요?',
      }),
    );
    settled.next('a');
    expect(state()).toBe('asking');
    answered('a', ASK, '무료요');
    settled.next('a');
    await asked(2);
  });

  it('만드는 사이에 PRD가 바뀌면 옛 PRD로 묻거나 합치지 않아요', async () => {
    builds.start('a');
    await asked(1);
    prds.add('a', SEEN);
    turns[0].finish({ counted: [], ask: ASK });
    await vi.waitFor(() => expect(state()).toBe('ready'));
    expect(builds.steps('a').at(-1)?.text).toContain('PRD가 바뀌어서 멈췄어요');
    prds.add('a', PRD);
    merges = [
      () => {
        prds.add('a', SEEN);
        return null;
      },
    ];
    builds.start('a');
    await asked(2);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('ready'));
    expect(mapped).toEqual([]);
  });

  it('한 번에 하나만 만들고, 기다리는 사이에 확정이 풀린 PRD는 만들지 않아요', async () => {
    builds.start('a');
    await asked(1);
    expect(builds.start('b').state).toBe('queued');
    expect(() => builds.start('b')).toThrow(ConflictException);
    stage = 'drafting';
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state('b')).toBe('none'));
    expect(turns).toHaveLength(1);
  });

  it('만들던 것을 취소하면 꺼질 때까지 알리고, 이어서 만들 수 있게 두고, 다음 요청으로 넘어가요', async () => {
    builds.start('a');
    builds.start('b');
    await asked(1);
    const canceling = {
      state: 'canceling',
      cancelable: false,
      doing: { text: '하던 작업을 취소하고 있어요.' },
    };
    expect(builds.cancel('a')).toMatchObject(canceling);
    turns[0].step({ kind: 'say', text: '꺼지기 전에 한 말' });
    expect(builds.find('a')).toMatchObject(canceling);
    expect(() => builds.cancel('a')).toThrow(ConflictException);
    await asked(2);
    expect(turns[1].turn.request).toBe('b');
    expect(builds.find('a')).toMatchObject({
      state: 'stopped',
      problem: '구현을 취소했어요. 구현을 계속하면 멈춘 곳부터 시작해요.',
    });
    expect(builds.start('a').state).toBe('queued');
    expect(builds.cancel('a').state).toBe('stopped');
  });

  it('합치다 에이전트가 고치는 중에 취소하면 main은 그대로 두고, 다시 합칠 때 마저 고친 뒤에 합쳐요', async () => {
    await built();
    merges = [() => null];
    checks = [{ problem: '충돌했어요' }];
    builds.merge('a', { head: 'a' });
    await asked(2);
    expect(builds.cancel('a')).toMatchObject({ state: 'canceling', cancelingMerge: true });
    await vi.waitFor(() => expect(state()).toBe('built'));
    expect(builds.find('a').held).toBe('합치기를 취소했어요.');
    expect(builds.changes('a')).toMatchObject({ files: [{ path: 'Server/main..a' }, {}] });
    expect(mapped).toEqual([]);
    builds.merge('a', { head: 'a' });
    await asked(3);
    expect(turns[2].turn.rework).toEqual({ problem: '충돌했어요' });
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('합치는 동안 서버가 꺼지면 다시 띄웠을 때 저절로 이어서 합치고, 고치던 것이 없으면 에이전트 없이 합쳐요', async () => {
    await built();
    merges = [() => null];
    isCheckStuck = true;
    builds.merge('a', { head: 'a' });
    await vi.waitFor(() => expect(builds.steps('a').at(-1)?.text).toContain('앱을 검사하고 있어요'));
    builds.onModuleDestroy();
    isCheckStuck = false;
    merges = [() => null];
    builds = started();
    expect(state()).toBe('merging');
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(1);
  });

  it('확정하지 않은 PRD는 만들지 않고, 바꿔서 다시 확정한 PRD는 새로 만들어요', async () => {
    stage = 'deciding';
    expect(() => builds.start('a')).toThrow('모두 PRD를 확정해야');
    stage = 'settled';
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
    prds.add('a', { ...PRD, rules: [] });
    expect(state()).toBe('ready');
  });

  it('만드는 동안 서버가 꺼지면 다시 띄웠을 때 저절로 이어서 만들어요', async () => {
    checks = [{ problem: '빌드가 깨졌어요' }];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    const { startedAt } = builds.find('a');
    builds.onModuleDestroy();
    builds = started();
    expect(builds.find('a')).toMatchObject({ state: 'building', startedAt });
    expect(waiting.get('a')).toBeUndefined();
    await asked(3);
    expect(turns[2].turn).toMatchObject({ request: 'a', rework: { problem: '빌드가 깨졌어요' } });
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('검사를 통과해서 바로 합치던 것은 서버를 다시 띄워도 에이전트에게 다시 시키지 않아요', async () => {
    merges = [
      () => {
        isCheckStuck = true;
        return null;
      },
    ];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(isCheckStuck).toBe(true));
    builds.onModuleDestroy();
    isCheckStuck = false;
    builds = started();
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(1);
  });

  it('합치다 부딪힌 것을 풀던 중에 서버가 꺼지면 다시 띄웠을 때 마저 풀게 한 뒤에 합쳐요', async () => {
    merges = [() => null];
    clashes = [[], ['product/map.json']];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    builds.onModuleDestroy();
    builds = started();
    expect(state()).toBe('merging');
    await asked(3);
    expect(turns[2].turn.rework?.problem).toContain('product/map.json');
    expect(mapped).toEqual([]);
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('만드는 사이에 PRD가 바뀐 채로 서버가 꺼졌으면 옛 PRD로 이어서 만들지 않아요', async () => {
    builds.start('a');
    await asked(1);
    prds.add('a', SEEN);
    builds.onModuleDestroy();
    builds = started();
    expect(state()).toBe('ready');
    expect(builds.steps('a').at(-1)?.text).toContain('PRD가 바뀌어서 멈췄어요');
    expect(turns).toHaveLength(1);
  });

  it('취소한 것은 다 꺼지기 전에 서버가 꺼져도 다시 띄웠을 때 이어서 만들지 않아요', async () => {
    builds.start('a');
    await asked(1);
    builds.cancel('a');
    builds = started();
    expect(builds.find('a')).toMatchObject({
      state: 'stopped',
      problem: expect.stringContaining('취소했어요.'),
    });
    expect(waiting.get('a')?.kind).toBe('build');
    expect(turns).toHaveLength(1);
  });

  it('차례를 기다리던 요청은 서버를 다시 띄워도 그 차례대로 만들어요', async () => {
    builds.start('b');
    await asked(1);
    builds.start('c');
    builds.start('a');
    settled.next('c');
    builds.onModuleDestroy();
    builds = started();
    expect(['b', 'c', 'a'].map(state)).toEqual(['building', 'queued', 'queued']);
    for (const count of [2, 3, 4]) {
      await asked(count);
      turns[count - 1].finish(MADE);
    }
    await vi.waitFor(() => expect(state('a')).toBe('merged'));
    expect(turns.map(({ turn }) => turn.request)).toEqual(['b', 'b', 'c', 'a']);
  });

  it('합치기를 기다리는 사이에 PRD를 바꿔 다시 확정하면, 앞서 만든 것을 합치지 않고 바뀐 PRD로 만들어요', async () => {
    await built();
    builds.start('b');
    await asked(2);
    expect(builds.merge('a', { head: 'a' }).state).toBe('merging');
    prds.add('a', PRD);
    settled.next('a');
    expect(state()).toBe('queued');
    turns[1].finish(MADE);
    await asked(3);
    expect(turns[2].turn).toMatchObject({ request: 'a', prd: PRD });
    expect(mapped).toEqual(['b', STRUCTURE]);
  });

  it('기다리던 것을 취소하면 앞서 만든 것이 그대로예요', async () => {
    await built();
    const made = builds.find('a');
    builds.start('b');
    await asked(2);
    expect(builds.merge('a', { head: 'a' }).state).toBe('merging');
    expect(builds.cancel('a')).toEqual(made);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state('b')).toBe('merged'));
    expect(builds.find('a')).toEqual(made);
    expect(mapped).toEqual(['b', STRUCTURE]);
  });
});

describe('이은 Mac', () => {
  it('일을 시킬 수 없으면 만들거나 차례를 기다리는 것에 그 까닭을 알려요', async () => {
    builds.start('a');
    await asked(1);
    builds.start('b');
    const doing = (): (string | undefined)[] => ['a', 'b'].map((id) => builds.find(id).doing?.text);
    expect(doing()).toEqual([
      'AI가 PRD를 보고 구현하고 있어요.',
      '앞 순서의 구현이 끝나기를 기다리고 있어요.',
    ]);
    away = 'Mac의 Nod를 켜요';
    expect(doing()).toEqual([away, away]);
  });

  it('하던 일을 놓치면 멈추지 않고 그 자리부터 이어서 해요', async () => {
    checks = [new LostCall()];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(state()).toBe('building');
    expect(waiting.get('a')).toBeUndefined();
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));

    await built(2);
    checks = [new LostCall()];
    merges = [() => null];
    builds.merge('a', { head: 'a' });
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(3);
  });

  it('놓친 사이에 다시 고르거나 운영자가 꺼도 하던 에이전트가 이어서 만들어요', async () => {
    checks = [new LostCall()];
    builds.start('a');
    await asked(1);
    chosen = 'codex';
    refusal = '운영자가 껐어요';
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].agent).toBe('claude');
  });

  it('켜지기를 기다리는 사이에 PRD가 바뀌면 옛 PRD로 만들지 않아요', async () => {
    clashes = [[]];
    builds.start('a');
    prds.add('a', SEEN);
    await vi.waitFor(() => expect(state()).toBe('ready'));
    expect(turns).toHaveLength(0);
  });

  it('바뀌면 합친 것은 그대로 두고, 다 만들었거나 만들다 만 것은 다시 만들게 해요', async () => {
    isOnGitHub = false;
    link(PROJECT, 'old');
    await built();
    checks = [{ problem: '하나' }, { problem: '둘' }, { problem: '셋' }];
    builds.start('b');
    for (const count of [2, 3, 4]) {
      await asked(count);
      turns[count - 1].finish(MADE);
    }
    await vi.waitFor(() => expect(state('b')).toBe('stopped'));
    builds.start('c');
    await asked(5);
    turns[4].finish(MADE);
    await vi.waitFor(() => expect(state('c')).toBe('merged'));

    link(PROJECT, 'new');
    const problem = '구현하는 Mac이 바뀌어서 처음부터 다시 구현해야 해요.';
    for (const id of ['a', 'b']) {
      expect(builds.find(id)).toMatchObject({ state: 'stopped', problem });
      expect(waiting.get(id)).toEqual({ kind: 'build', reason: problem });
    }
    expect(state('c')).toBe('merged');
    decide('a', {});
    await asked(6);
    expect(turns[5].turn.rework).toBeUndefined();
  });
});

describe('앞의 Mac을 기다리다 다른 Mac에 이으면', () => {
  it('만들던 것은 고칠 것을 잊고 처음부터 저절로 다시 만들어요', async () => {
    isOnGitHub = false;
    link(PROJECT, 'old');
    checks = [{ problem: '빌드가 깨졌어요' }];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    chosen = 'codex';
    link(PROJECT, 'new');
    await asked(3);
    expect(turns.map(({ agent }) => agent)).toEqual(['claude', 'claude', 'codex']);
    expect(turns[2].turn.rework).toBeUndefined();
    expect(waiting.get('a')).toBeUndefined();
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('합치라고 한 것도 돌려보내면서 적은 것부터 다시 만들고, 만든 것을 보고 합치게 해요', async () => {
    isOnGitHub = false;
    link(PROJECT, 'old');
    const sentBack = async (id: string): Promise<void> => {
      const before = turns.length;
      builds.start(id);
      await asked(before + 1);
      turns[before].finish(MADE);
      await vi.waitFor(() => expect(state(id)).toBe('built'));
      decide(id, { note: '버튼을 더 크게요' });
      await asked(before + 2);
      turns[before + 1].finish(MADE);
      await vi.waitFor(() => expect(state(id)).toBe('built'));
    };
    for (const id of ['a', 'b']) prds.add(id, SEEN);
    await sentBack('a');
    await sentBack('b');
    isCheckStuck = true;
    merges = [() => null];
    for (const id of ['a', 'b']) builds.merge(id, { head: id });
    await vi.waitFor(() => expect(builds.steps('a').at(-1)?.text).toBe('앱을 검사하고 있어요.'));
    expect([state('a'), state('b')]).toEqual(['merging', 'merging']);

    isCheckStuck = false;
    link(PROJECT, 'new');
    for (const [at, id] of ['a', 'b'].entries()) {
      await asked(5 + at);
      expect(turns[4 + at].turn).toMatchObject({
        request: id,
        rework: { problem: expect.stringContaining('버튼을 더 크게요') },
      });
      turns[4 + at].finish(MADE);
      await vi.waitFor(() => expect(builds.find(id)).toMatchObject({ state: 'built', head: id }));
    }
    expect(mapped).toEqual([]);
  });
});

describe('시킨 사람의 Mac', () => {
  /** 민지가 올리고 나와 함께 확정한 요청이에요. */
  beforeEach(() => {
    link(PROJECT, 'mine');
    link(MANAGER, 'mine');
    const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
    const from = { author: 'minji', participants: [MANAGER, 'minji'], direct: false };
    requests.open({ id: 'd', label: 'd', idea: '찍고 싶어요.', ...from });
    prds.add('d', SEEN);
  });

  it('기능을 올린 사람의 Mac에서 저절로 만들고, 다른 사람의 Mac이 하는 일을 기다리지 않아요', async () => {
    link('minji', 'hers');
    for (const id of ['a', 'b', 'd']) settled.next(id);
    await asked(2);
    expect(askers).toEqual([MANAGER, 'minji']);
    expect(['a', 'b', 'd'].map(state)).toEqual(['building', 'queued', 'building']);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    expect(state('b')).toBe('queued');
  });

  it('올린 사람이 Mac을 잇지 않았으면 까닭을 알리고, Mac이 있는 참여자가 시작하면 그 사람의 Mac에서 만들어요', async () => {
    settled.next('d');
    expect(state('d')).toBe('ready');
    expect(waiting.get('d')).toMatchObject({ reason: expect.stringContaining('민지 님의 Mac') });
    away = '자기 Mac을 이어요';
    expect(() => acting.run({ member: 'minji' }, () => builds.start('d'))).toThrow(
      new ConflictException(away),
    );
    builds.start('d');
    await asked(1);
    expect(askers).toEqual([MANAGER]);
  });

  it('만든 사람의 Mac이 꺼져 있으면 합치라고 한 사람의 Mac이 PR에서 이어받아 검사만 하고 합쳐요', async () => {
    link('minji', 'hers');
    settled.next('d');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    link('minji', 'hers', false);
    expect(state('d')).toBe('built');
    builds.merge('d', { head: 'd' });
    await vi.waitFor(() => expect(state('d')).toBe('merged'));
    expect(askers).toEqual(['minji', MANAGER]);
    expect(turns).toHaveLength(1);
  });

  it('만든 사람의 Mac이 켜져 있으면 다른 사람이 돌려보내도 거기서 이어서 고쳐요', async () => {
    link('minji', 'hers');
    settled.next('d');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    decide('d', { note: '버튼을 더 크게요' });
    await asked(2);
    expect(askers).toEqual(['minji', 'minji']);
  });

  it('만든 사람이 Mac을 바꾸면 PR에서 이어받고, 그때 고른 에이전트가 맡아요', async () => {
    link('minji', 'hers');
    settled.next('d');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    merges = [() => null];
    clashes = [['Hello.swift']];
    builds.merge('d', { head: 'd' });
    await asked(2);
    chosen = 'codex';
    link('minji', 'new');
    await asked(3);
    expect(turns.map(({ agent }) => agent)).toEqual(['claude', 'claude', 'codex']);
    expect(builds.steps('d').map(({ text }) => text)).toContain(
      '다른 Mac에서 GitHub에 푸시한 코드를 넘겨받고 있어요.',
    );
  });

  it('Mac을 모두 끊은 뒤에 합치라고 해도 만든 사람의 일로 남아요', async () => {
    link('minji', 'hers');
    settled.next('d');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    macs = {};
    builds.merge('d', { head: 'd' });
    await vi.waitFor(() => expect(state('d')).toBe('merged'));
    expect(new SqliteRequestBuildRepository(database).latest('d')!.person).toBe('minji');
  });

  it('모두 프로젝트의 Mac에서 하면 마지막에 시킨 사람의 일로 하고, 다시 확정하면 올린 사람의 일로 해요', async () => {
    isOnGitHub = false;
    settled.next('d');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    decide('d', { note: '버튼을 더 크게요' });
    await asked(2);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state('d')).toBe('built'));
    prds.add('d', SEEN);
    settled.next('d');
    await asked(3);
    expect(askers).toEqual(['minji', MANAGER, 'minji']);
  });

  it('PR에 올리기 전에 멈춘 것은 이어받을 수 없어서 새 Mac이 처음부터 만들어요', async () => {
    link('minji', 'hers');
    settled.next('d');
    await asked(1);
    builds.cancel('d');
    await vi.waitFor(() => expect(state('d')).toBe('stopped'));
    link('minji', 'hers', false);
    builds.start('d');
    await asked(2);
    expect(askers).toEqual(['minji', MANAGER]);
    expect(turns[1].turn.rework).toBeUndefined();
    expect(builds.steps('d').map(({ text }) => text)).toContain(
      '구현하는 Mac이 바뀌어서 처음부터 다시 구현하고 있어요.',
    );
  });
});

describe('만든 것 보기', () => {
  it('사본을 지운 뒤에도 바뀐 파일과 화면을 볼 수 있어요', async () => {
    await built();
    hasCopies = false;
    builds = started();
    expect(builds.changes('a')).toMatchObject({
      count: 2,
      files: [{ path: 'Server/main..a' }, { path: 'Hello.swift' }],
    });
    expect(shot('near-photo')).toBe('png');
  });

  it('다시 만들어 검사를 통과하면 앞서 만든 것의 파일과 화면은 남지 않아요', async () => {
    await built();
    waiting.clear();
    prds.add('a', PRD);
    hasCopies = false;
    builds.start('a');
    await asked(2);
    expect(builds.changes('a').count).toBe(2);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(builds.changes('a').count).toBe(0);
    expect(() => shot('near-photo')).toThrow(NotFoundException);
  });

  it('화면을 받다가 취소하거나 서버가 꺼지면 앞서 만든 것을 그대로 두고, 이어서 만들면 모두 새로 받아요', async () => {
    const both = { ...SEEN, rules: SEEN.rules.map((rule) => ({ ...rule, check: 'screen' as const })) };
    const seen = (): string[] => both.rules.map(({ id }) => shot(id));
    const receiving = async (count: number): Promise<void> => {
      await asked(count);
      shots = ['new', null];
      turns[count - 1].finish(MADE);
      await vi.waitFor(() => expect(shots).toEqual([]));
    };
    prds.add('a', both);
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('built'));

    decide('a', { note: '버튼을 더 크게요' });
    await receiving(2);
    builds.cancel('a');
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    expect(seen()).toEqual(['png', 'png']);

    builds.start('a');
    await receiving(3);
    builds.onModuleDestroy();
    expect(seen()).toEqual(['png', 'png']);
    builds = started();
    await asked(4);
    shots = ['new', 'new'];
    turns[3].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('built'));
    expect(seen()).toEqual(['new', 'new']);
  });

  it('요청을 지우면 만든 것의 파일과 화면도 함께 지워요', async () => {
    await built();
    const requests = new SqliteFeatureRequestRepository(database);
    const request = requests.find('a')!;
    requests.remove('a');
    requests.save(request);
    expect(builds.changes('a').count).toBe(0);
    expect(() => shot('near-photo')).toThrow(NotFoundException);
  });
});

describe('쉬고 있는 구현의 결정', () => {
  /** 결정을 받지 않으면 누구도 이어 가지 않는 상태에서는 언제나 기다리는 결정이 있어야 해요. */
  const decisions = (): (string | undefined)[] => [state(), waiting.get('a')?.kind];

  it('만들기 전, 멈춘 뒤, 다 만든 뒤처럼 저절로 이어 가지 않는 때마다 올라오고 이어 가면 내려가요', async () => {
    expect(decisions()).toEqual(['ready', 'build']);
    checks = [{ problem: '하나' }, { problem: '둘' }, { problem: '셋' }];
    prds.add('a', SEEN);
    decide('a', {});
    expect(decisions()).toEqual(['building', undefined]);
    for (const count of [1, 2, 3]) {
      await asked(count);
      turns[count - 1].finish(MADE);
    }
    await vi.waitFor(() => expect(decisions()).toEqual(['stopped', 'build']));
    expect(waiting.get('a')?.reason).toBe('셋');
    decide('a', {});
    await asked(4);
    turns[3].finish(MADE);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
    expect(waiting.get('a')?.reason).toContain('구현 결과를 확인하고 합쳐 주세요.');
    merges = [
      () => {
        throw new Error('앱 폴더의 변경과 겹쳐요');
      },
    ];
    decide('a', {});
    expect(decisions()).toEqual(['merging', undefined]);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
    expect(waiting.get('a')?.reason).toBe('앱 폴더의 변경과 겹쳐요');
    decide('a', {});
    await vi.waitFor(() => expect(decisions()).toEqual(['merged', undefined]));
    expect(turns).toHaveLength(4);
  });

  it('취소하면 차례를 기다리던 것이든 만들던 것이든 다시 올라와요', async () => {
    builds.start('b');
    await asked(1);
    builds.start('a');
    expect(decisions()).toEqual(['queued', undefined]);
    builds.cancel('a');
    expect(decisions()).toEqual(['ready', 'build']);
    builds.cancel('b');
    await vi.waitFor(() => expect(waiting.get('b')?.reason).toContain('구현을 취소했어요.'));
  });

  it('운영자가 꺼 둔 동안 확정한 PRD는 만들지 않고 올리고, 앞의 PRD로 기다리던 합치기는 거둬요', async () => {
    await built();
    builds.start('b');
    await asked(2);
    builds.merge('a', { head: 'a' });
    off = '꺼 뒀어요.';
    prds.add('a', PRD);
    settled.next('a');
    expect(decisions()).toEqual(['ready', 'build']);
    expect(waiting.get('a')?.reason).toBe('확정했지만 아직 구현을 시작하지 않았어요.');
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state('b')).toBe('merged'));
    expect(turns).toHaveLength(2);
    expect(mapped).toEqual(['b', STRUCTURE]);
  });

  it('돌려보내면 합치지 않고, 적은 것을 이어서 만드는 에이전트가 먼저 고치게 한 뒤에 다시 물어요', async () => {
    await built();
    decide('a', { note: '버튼을 더 크게 해 주세요' });
    await asked(2);
    expect(turns[1].turn.rework).toEqual({
      problem: '사람이 수정을 요청했어요.\n버튼을 더 크게 해 주세요',
    });
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
    expect(mapped).toEqual([]);
    decide('a', {});
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(2);
  });

  it('돌려보내며 적은 것은 고칠 때까지, 취소하거나 서버가 꺼지거나 막혀서 물어도 남아요', async () => {
    const left = (count: number): string | undefined => turns[count - 1].turn.rework?.problem;
    await built();
    builds.start('b');
    await asked(2);
    decide('a', { note: '버튼을 더 크게 해 주세요' });
    builds.cancel('a');
    expect(decisions()).toEqual(['stopped', 'build']);
    expect(waiting.get('a')?.reason).toContain('수정을 요청했어요.');
    expect(builds.changes('a')).toMatchObject({ files: [{ path: 'Server/main..a' }, {}] });
    decide('a', { note: '색도 바꿔 주세요' });
    builds.onModuleDestroy();
    builds = started();
    expect(decisions()).toEqual(['queued', undefined]);
    await asked(3);
    turns[2].finish(MADE);
    await asked(4);
    expect(left(4)).toBe('사람이 수정을 요청했어요.\n버튼을 더 크게 해 주세요\n\n색도 바꿔 주세요');
    turns[3].finish({ counted: [], ask: ASK });
    await vi.waitFor(() => expect(decisions()).toEqual(['asking', undefined]));
    answered('a', ASK, '무료요');
    settled.next('a');
    await asked(5);
    expect(left(5)).toBe(left(4));
  });

  it('돌려보내며 적은 것은 main과 부딪히거나 검사에 걸려도 묻히지 않고, 고친 것을 본 뒤에는 넘기지 않아요', async () => {
    const left = (count: number): string | undefined => turns[count - 1].turn.rework?.problem;
    const wanted = '사람이 수정을 요청했어요.\n버튼을 더 크게 해 주세요';
    await built();
    clashes = [['Share.swift']];
    checks = [{ problem: '빌드가 깨졌어요' }];
    decide('a', { note: '버튼을 더 크게 해 주세요' });
    await asked(2);
    expect(left(2)).toBe(
      `${wanted}\n\n\`main\`과 충돌한 파일이에요. 양쪽이 하려던 변경을 모두 살려서 해결해요.\nShare.swift`,
    );
    turns[1].finish(MADE);
    await asked(3);
    expect(turns[2].turn.rework).toEqual({ session: 's', problem: '빌드가 깨졌어요' });
    builds.cancel('a');
    await vi.waitFor(() => expect(decisions()).toEqual(['stopped', 'build']));
    decide('a', {});
    await asked(4);
    expect(left(4)).toBe(`${wanted}\n\n빌드가 깨졌어요`);
    turns[3].finish(MADE);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
    decide('a', { note: '색도 바꿔 주세요' });
    await asked(5);
    expect(left(5)).toBe('사람이 수정을 요청했어요.\n색도 바꿔 주세요');
  });

  it('돌려보낸 것은 화면으로 확인할 규칙이 없어도 사람이 다시 본 뒤에 합쳐요', async () => {
    merges = [
      () => {
        throw new Error('앱 폴더의 변경과 겹쳐요');
      },
    ];
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(waiting.get('a')?.reason).toBe('앱 폴더의 변경과 겹쳐요'));
    decide('a', { note: '버튼을 더 크게 해 주세요' });
    await asked(2);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
    expect(waiting.get('a')?.reason).toBe('요청한 수정을 마쳤어요. 구현 결과를 확인하고 합쳐 주세요.');
    decide('a', {});
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('돌려보내서 고친 것을 보기 전에 PRD를 다시 확정해도 사람이 본 뒤에 합쳐요', async () => {
    builds.start('a');
    await asked(1);
    builds.cancel('a');
    await vi.waitFor(() => expect(decisions()).toEqual(['stopped', 'build']));
    decide('a', { note: '버튼을 더 크게 해 주세요' });
    await asked(2);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
    waiting.clear();
    prds.add('a', { ...PRD, events: ['친구에게 보내기'], excluded: ['여러 명에게 보내기'] });
    settled.next('a');
    await asked(3);
    turns[2].finish(MADE);
    await vi.waitFor(() => expect(decisions()).toEqual(['built', 'merge']));
  });

  it('보는 사이에 다시 만들었으면 앞의 것을 보고 누른 합치기를 받지 않아요', async () => {
    await built();
    expect(() => builds.merge('a', { head: '앞에서 만든 것' })).toThrow(
      '확인하는 사이에 AI가 다시 구현했어요.',
    );
    expect(decisions()).toEqual(['built', 'merge']);
  });

  it('만드는 사이에 다시 확정한 것을 취소하면 기다리던 차례와 만들던 것을 함께 멈춰요', async () => {
    builds.start('a');
    await asked(1);
    settled.next('a');
    expect(builds.cancel('a').state).toBe('canceling');
    await vi.waitFor(() => expect(decisions()).toEqual(['stopped', 'build']));
    expect(turns).toHaveLength(1);
  });

  it('PRD 화면에서 눌러도 결정할 일의 결정을 끝내요', async () => {
    await built();
    expect(decisions()).toEqual(['built', 'merge']);
    expect(builds.merge('a', { head: 'a' }).state).toBe('merging');
    expect(decisions()).toEqual(['merging', undefined]);
  });
});

describe('앱의 서버 구성', () => {
  const PLAN: ServerPlan = {
    why: '하루에 천 명쯤 써요.',
    dailyUsers: 1000,
    size: 'shared-cpu-1x',
    memoryMb: 512,
    machines: 1,
    database: 'developer',
    storageGb: 1,
    trafficGb: 1,
  };
  const TWO: ServerPlan = { ...PLAN, machines: 2 };
  const write = (plan: ServerPlan): string => (hosting = JSON.stringify(plan));
  /** `count`번째 에이전트가 마친 뒤에 확정을 기다리게 해요. */
  async function proposed(count: number, id = 'a'): Promise<void> {
    await asked(count);
    turns[count - 1].finish(MADE);
    await vi.waitFor(() => expect(waiting.get(id)?.kind).toBe('hosting'));
  }

  it('적지 않았거나 틀리면 고치게 하고, 확정하면 다시 만들지 않고 합쳐요', async () => {
    hosting = null;
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await asked(2);
    expect(turns[1].turn.rework?.problem).toContain('서버 구성(`Server/hosting.json`): 파일이 없어요.');
    write(PLAN);
    await proposed(2);
    expect(waiting.get('a')).toEqual({ kind: 'hosting', hosting: { plan: PLAN, before: undefined } });
    expect(builds.find('a')).toMatchObject({
      state: 'asking',
      problem: '결정할 일에서 서버 구성을 확정해야 main에 합칠 수 있어요.',
    });
    expect(() => builds.merge('a', { head: 'a' })).toThrow(ConflictException);
    decide('a', {});
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(2);
  });

  it('`main`의 구성과 같으면 묻지 않고, 바뀌면 앞의 것과 함께 물어요', async () => {
    write(PLAN);
    builds.start('a');
    await proposed(1);
    decide('a', {});
    await vi.waitFor(() => expect(state()).toBe('merged'));
    confirmed = undefined;
    write({ ...PLAN, why: '다시 어림했어요.', dailyUsers: 1200 });
    builds.start('b');
    await asked(2);
    turns[1].finish(MADE);
    await vi.waitFor(() => expect(state('b')).toBe('merged'));
    write(TWO);
    builds.start('c');
    await proposed(3, 'c');
    expect(waiting.get('c')).toMatchObject({ hosting: { plan: TWO, before: { dailyUsers: 1200 } } });
  });

  it('돌려보내면 적은 것부터 고치고, 고친 구성을 다시 물어요', async () => {
    write(TWO);
    builds.start('a');
    await proposed(1);
    clashes = [['Server/hosting.json']];
    decide('a', { note: '한 대로 시작해요' });
    await asked(2);
    const { problem } = turns[1].turn.rework!;
    expect(problem).toContain('수정을 요청했어요.\n한 대로 시작해요');
    expect(problem).toContain('충돌한 파일');
    write(PLAN);
    await proposed(2);
    expect(waiting.get('a')).toMatchObject({ hosting: { plan: PLAN } });
    decide('a', {});
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });

  it('화면으로 볼 규칙이 있으면 구성을 확정한 뒤에 보고 합치게 해요', async () => {
    prds.add('a', SEEN);
    write(PLAN);
    builds.start('a');
    await proposed(1);
    decide('a', {});
    expect(state()).toBe('built');
    expect(waiting.get('a')).toMatchObject({ kind: 'merge', reason: expect.stringContaining('화면에서') });
    decide('a', {});
    await vi.waitFor(() => expect(state()).toBe('merged'));
    expect(turns).toHaveLength(1);
  });

  it('확정을 기다리다 서버를 다시 띄워도 그대로 기다려요', async () => {
    write(PLAN);
    builds.start('a');
    await proposed(1);
    waiting.clear();
    builds = started();
    expect(waiting.get('a')).toMatchObject({ kind: 'hosting' });
    expect(state()).toBe('asking');
  });

  it('구성을 알려 주지 않는 예전 Mac에서 만든 것은 묻지 않고 합쳐요', async () => {
    builds.start('a');
    await asked(1);
    turns[0].finish(MADE);
    await vi.waitFor(() => expect(state()).toBe('merged'));
  });
});

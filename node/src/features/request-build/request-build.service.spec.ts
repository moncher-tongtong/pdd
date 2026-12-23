import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConflictException } from '@nestjs/common';
import { Subject } from 'rxjs';
import { SqliteDatabase } from '../../infrastructure/sqlite/sqlite-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteRequestBuildRepository } from '../../infrastructure/sqlite/sqlite-request-build.repository.js';
import { SqliteRequestPrdRepository } from '../../infrastructure/sqlite/sqlite-request-prd.repository.js';
import type { CodeStructure } from '../code-structure/entities/code-structure.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { Prd } from '../request-prd/entities/request-prd.entity.js';
import type { PrdStage } from '../task/entities/task.entity.js';
import type { TaskService } from '../task/task.service.js';
import type { BuildOutcome, BuildStep } from './entities/request-build.entity.js';
import type { BuildTurn } from './interfaces/build-agent.interface.js';
import { RequestBuildService } from './request-build.service.js';

const PRD = {
  rules: [
    { id: 'one-friend', text: '한 번에 한 명에게 보내요.', check: 'test' },
    { id: 'near-photo', text: '버튼이 사진 옆에 보여요.', check: 'screen' },
  ],
} as Prd;
const TEST = 'ShareTests/한 명에게만 보내요';
const COVERED: BuildOutcome = { covered: [{ rule: 'one-friend', tests: [TEST] }] };
const passing = (outcome = 'passed'): CodeStructure => ({
  nodes: [],
  links: [],
  tests: [TEST],
  results: { ranAt: 1, outcomes: { [TEST]: outcome } },
});

let root: string;
let database: SqliteDatabase;
let prds: SqliteRequestPrdRepository;
let settled: Subject<string>;
let stage: PrdStage;
let builds: RequestBuildService;
/** 에이전트에게 시킨 것과 그 답을 정하는 함수예요. */
let turns: {
  turn: BuildTurn;
  step: (step: Omit<BuildStep, 'at'>) => void;
  finish: (outcome: unknown) => void;
}[];
/** 앱의 검사가 차례로 내놓을 것이에요. 다 쓰면 통과해요. */
let checks: ({ problem: string } | CodeStructure)[];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-build-'));
  database = new SqliteDatabase(join(root, 'pdd.db'));
  prds = new SqliteRequestPrdRepository(database);
  stage = 'settled';
  turns = [];
  checks = [];
  builds = started();
  for (const id of ['a', 'b']) {
    const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
    requests.open({ id, label: id, idea: '보내고 싶어요.', deployNow: false });
    prds.add(id, PRD);
  }
});
afterEach(() => rmSync(root, { recursive: true }));

function started(): RequestBuildService {
  settled = new Subject();
  return new RequestBuildService(
    new SqliteRequestBuildRepository(database),
    new FeatureRequestService(new SqliteFeatureRequestRepository(database)),
    prds,
    { settled, prdStage: () => stage } as unknown as TaskService,
    {
      open: async (id) => `/builds/${id}`,
      commit: async () => {},
      check: async () => checks.shift() ?? passing(),
      branch: (id) => `request/${id}`,
    },
    {
      build: (turn, _schema, step) =>
        new Promise((resolve) => {
          turns.push({ turn, step, finish: (outcome) => resolve({ outcome, session: 's' }) });
        }),
    },
  );
}
const state = (id = 'a'): string => builds.find(id).state;
/** 에이전트가 `count`번째 일을 받을 때까지 기다려요. */
const asked = (count: number): Promise<void> => vi.waitFor(() => expect(turns).toHaveLength(count));

describe('확정한 PRD 만들기', () => {
  it('PRD를 확정하면 바로 만들고, 검사를 통과하면 만든 브랜치를 알려요', async () => {
    expect(state()).toBe('ready');
    settled.next('a');
    await asked(1);
    turns[0].step({ kind: 'say', text: '테스트를 써요.' });
    turns[0].step({ kind: 'read', text: 'Hello.swift' });
    expect(builds.find('a')).toEqual({ state: 'building', doing: '테스트를 써요.' });
    expect(turns[0].turn).toEqual({ folder: '/builds/a', requestId: 'a' });
    turns[0].finish(COVERED);
    await vi.waitFor(() => expect(builds.find('a')).toEqual({ state: 'built', branch: 'request/a' }));
    expect(started().find('a').state).toBe('built');
  });

  it('검사에 걸리거나 규칙을 확인한 테스트가 없으면 까닭을 알려 고치게 하고, 두 번 고쳐도 안 되면 멈춰요', async () => {
    checks = [{ problem: '빌드가 깨졌어요' }, passing('failed')];
    builds.start('a');
    await asked(1);
    turns[0].finish(COVERED);
    await asked(2);
    expect(turns[1].turn.rework).toEqual({ session: 's', problem: '빌드가 깨졌어요' });
    turns[1].finish(COVERED);
    await asked(3);
    expect(turns[2].turn.rework?.problem).toBe(`규칙 one-friend의 테스트가 통과한 기록이 없어요: ${TEST}`);
    turns[2].finish({ covered: [] });
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    expect(builds.find('a').problem).toBe(
      '규칙 one-friend를 확인하는 테스트가 없어요: 한 번에 한 명에게 보내요.',
    );
    expect(builds.start('a').state).toBe('building');
  });

  it('서버의 단계와 에이전트가 한 일, 걸린 것을 이어서 만든 것까지 차례로 남겨요', async () => {
    checks = [{ problem: '빌드가 깨졌어요' }];
    builds.start('a');
    await asked(1);
    turns[0].step({ kind: 'edit', text: 'Hello.swift', detail: '+ 새 줄' });
    turns[0].finish(COVERED);
    await asked(2);
    turns[1].finish({ covered: [], question: '돈을 받나요?' });
    await vi.waitFor(() => expect(state()).toBe('stopped'));
    builds = started();
    builds.start('a');
    await asked(3);
    expect(builds.steps('a').map(({ kind, text }) => `${kind} ${text}`)).toEqual([
      'stage 앱 저장소의 사본을 준비해요.',
      'stage PRD를 보고 만들게 해요.',
      'edit Hello.swift',
      'stage 서버가 앱의 검사를 다시 돌려요.',
      'failed 빌드가 깨졌어요',
      'stage 걸린 것을 고치게 해요.',
      'failed 돈을 받나요?',
      'stage 앱 저장소의 사본을 준비해요.',
      'stage PRD를 보고 만들게 해요.',
    ]);
    expect(builds.steps('a')[2].detail).toBe('+ 새 줄');
    expect(builds.steps('b')).toEqual([]);
  });

  it('사람이 정해야 하는 것이 나오면 물음을 남기고 멈춰요', async () => {
    builds.start('a');
    await asked(1);
    turns[0].finish({ covered: [], question: '돈을 받나요?' });
    await vi.waitFor(() => expect(builds.find('a')).toEqual({ state: 'stopped', problem: '돈을 받나요?' }));
  });

  it('한 번에 하나만 만들고, 기다리는 사이에 확정이 풀린 PRD는 만들지 않아요', async () => {
    builds.start('a');
    await asked(1);
    expect(builds.start('b').state).toBe('queued');
    expect(() => builds.start('b')).toThrow(ConflictException);
    stage = 'drafting';
    turns[0].finish(COVERED);
    await vi.waitFor(() => expect(state('b')).toBe('none'));
    expect(turns).toHaveLength(1);
  });

  it('확정하지 않은 PRD는 만들지 않고, 바꿔서 다시 확정한 PRD는 새로 만들어요', async () => {
    stage = 'deciding';
    expect(() => builds.start('a')).toThrow('모두 확정해야');
    stage = 'settled';
    builds.start('a');
    await asked(1);
    turns[0].finish(COVERED);
    await vi.waitFor(() => expect(state()).toBe('built'));
    prds.add('a', { ...PRD, rules: [] });
    expect(state()).toBe('ready');
  });

  it('만드는 동안 서버가 꺼지면 멈춘 것으로 두고 저절로 다시 만들지 않아요', async () => {
    builds.start('a');
    await asked(1);
    builds.onModuleDestroy();
    builds = started();
    expect(builds.find('a')).toEqual({ state: 'stopped', problem: '만드는 동안 서버가 꺼졌어요.' });
    expect(turns).toHaveLength(1);
  });
});

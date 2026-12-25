import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NotFoundException } from '@nestjs/common';
import { FROM_IDEA, MANAGER, teamIn } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteIdeaRepository } from '../../infrastructure/sqlite/sqlite-idea.repository.js';
import { SqliteReleaseRepository } from '../../infrastructure/sqlite/sqlite-release.repository.js';
import { SqliteTaskRepository } from '../../infrastructure/sqlite/sqlite-task.repository.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { Task, Vote } from '../task/entities/task.entity.js';
import type { TeamService } from '../team/team.service.js';
import { RequestRecordService } from './request-record.service.js';

const ASK = { id: 'price', question: '돈을 받나요?', why: '되돌리기 어려워요.', suggestion: '무료로 해요.' };

let root: string;
let database: ProjectDatabase;
let team: TeamService;
let ideas: SqliteIdeaRepository;
let tasks: SqliteTaskRepository;
let releases: SqliteReleaseRepository;
let records: RequestRecordService;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-record-'));
  database = new ProjectDatabase(join(root, 'pdd.db'));
  team = teamIn(new SharedDatabase(join(root, 'shared.db')));
  ideas = new SqliteIdeaRepository(database);
  tasks = new SqliteTaskRepository(database);
  releases = new SqliteReleaseRepository(database);
  const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  records = new RequestRecordService(requests, ideas, tasks, releases, team);
  for (const id of ['a', 'b']) requests.open({ id, label: '공유', idea: '보내고 싶어요.', ...FROM_IDEA });
  database.run("INSERT INTO prd (id, request_id, created_at, body) VALUES (1, 'a', 0, '{}')");
  database.run("INSERT INTO build (id, request_id, prd_id, created_at) VALUES (1, 'a', 1, 0)");
});
afterEach(() => {
  database.close();
  rmSync(root, { recursive: true });
});

const vote = (createdAt: number, decided: Partial<Vote> = {}): Vote => ({
  member: MANAGER,
  roles: ['CEO'],
  approve: true,
  createdAt,
  ...decided,
});
const decided = (task: Pick<Task, 'id' | 'kind'> & Partial<Task>): void =>
  tasks.save({
    requestId: 'a',
    prdVersion: 1,
    createdAt: 0,
    state: 'approved',
    votes: [],
    replaced: [],
    ...task,
  });

it('아이디어 컨펌부터 배포까지 누가 어떤 역할로 무엇을 정했는지 먼저 한 것부터 내놓아요', () => {
  const minji = team.addMember({ name: '민지', roles: [], manages: false }).id;
  ideas.add({ id: 'a', author: MANAGER, createdAt: 0, label: '공유', body: '보내고 싶어요.' });
  ideas.confirm('a', { member: minji, roles: ['기획'], createdAt: 1 });
  decided({ id: 'merge', kind: 'merge', votes: [vote(4)] });
  decided({ id: 'ask', kind: 'ask', ask: ASK, votes: [vote(2, { note: '무료요' })] });
  decided({ id: 'prd', kind: 'prd', votes: [vote(3, { member: minji, roles: [] })] });
  releases.enqueue({ build: 1, requestId: 'a' }, { member: MANAGER, roles: ['CTO'] });

  const me = team.name(MANAGER);
  expect(records.list('a')).toMatchObject([
    { name: '민지', roles: ['기획'], deed: '아이디어를 컨펌했어요', createdAt: 1 },
    { name: me, roles: ['CEO'], deed: '질문에 답했어요', question: '돈을 받나요?', note: '무료요' },
    { name: '민지', roles: [], deed: 'PRD를 확정했어요' },
    { name: me, deed: 'main에 합치기로 했어요' },
    { name: me, roles: ['CTO'], deed: '배포를 눌렀어요' },
  ]);
  expect(records.list('b')).toEqual([]);
  expect(() => records.list('none')).toThrow(NotFoundException);
});

it('바꾼 답과 내용이 바뀌어 취소된 확정도 지금은 따르지 않는 이유와 함께 남아요', () => {
  decided({ id: 'old', kind: 'prd', state: 'withdrawn', votes: [vote(1)] });
  decided({
    id: 'ask',
    kind: 'ask',
    ask: ASK,
    votes: [vote(3, { note: '유료요' })],
    replaced: [vote(2, { note: '무료요' })],
  });
  expect(records.list('a').map(({ note, outdated }) => [note, outdated])).toEqual([
    [undefined, '그 뒤에 내용이 바뀌어서 취소됐어요.'],
    ['무료요', '나중에 결정을 바꿨어요.'],
    ['유료요', undefined],
  ]);
});

it('사람이 누르지 않고 스스로 나간 배포는 누구의 결정으로도 적지 않아요', () => {
  releases.enqueue({ build: 1, requestId: 'a' });
  expect(records.list('a')).toEqual([]);
});

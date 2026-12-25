import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteTaskRepository } from '../../infrastructure/sqlite/sqlite-task.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteProductDefinitionRepository } from '../../infrastructure/sqlite/sqlite-product-definition.repository.js';
import { SqliteRequestChatRepository } from '../../infrastructure/sqlite/sqlite-request-chat.repository.js';
import { SqliteRequestPrdRepository } from '../../infrastructure/sqlite/sqlite-request-prd.repository.js';
import { ALL_ON, choosing, FROM_IDEA, LEADING, led, MANAGER, NO_MAC, teamIn } from '../../../test/base.js';
import type { ServerPlan } from '../../utils/server-plan.util.js';
import { Place } from '../../place.js';
import { acting } from '../account/account.service.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import type { BuildAsk, Prd, PrdAsk } from '../request-prd/entities/request-prd.entity.js';
import { RequestDeployService } from '../request-deploy/request-deploy.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { TeamService } from '../team/team.service.js';
import { byTurn, TaskService, turnedAt } from './task.service.js';
import type { BuildDecision } from './entities/task.entity.js';
import type { TaskResponse } from './interfaces/task-response.interface.js';

const PRD: Prd = {
  line: { id: 'photo', label: '사진', goal: '사진을 남기고 싶어요.' },
  product: { id: 'share', label: '공유', problem: '혼자만 봐요.' },
  can: '사용자가 친구에게 사진을 보낼 수 있어요.',
  hypothesis: '그래서 사용자가 친구를 데려올 거예요.',
  rules: [{ id: 'one-friend', text: '한 번에 한 명에게 보내요.', check: 'test' }],
  screens: [],
  excluded: [],
  events: ['친구에게 보내기'],
  decided: [],
  asks: [],
  open: [],
};
const ASK: PrdAsk = {
  id: 'price',
  topic: 'business',
  question: '돈을 받나요?',
  why: '값을 정하면 되돌리기 어려워요.',
  suggestion: '무료로 시작해요.',
};
const FASTER: Prd = { ...PRD, excluded: ['여러 명에게 보내기'] };

let root: string;
/** 에이전트가 다음에 적을 PRD예요. */
let next: () => Prd | Promise<Prd>;
/** 에이전트가 답을 마치게 해요. */
let answer: () => void;
/** 에이전트가 답하다 멈추게 해요. */
let stop: () => void;
let team: TeamService;
let database: ProjectDatabase;
let shared: SharedDatabase;
let repository: SqliteTaskRepository;
let chat: RequestChatService;
let tasks: TaskService;
let deploys: RequestDeployService;
let id: string;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'pdd-task-'));
  database = new ProjectDatabase(join(root, 'pdd.db'));
  const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  const chats = new SqliteRequestChatRepository(database);
  shared = new SharedDatabase(join(root, 'shared.db'));
  team = teamIn(shared);
  const reply = () =>
    new Promise<{ text: string; session: string }>((resolve, reject) => {
      answer = () => resolve({ text: '네', session: 's' });
      stop = () => reject(new Error('한도를 다 썼어요'));
    });
  const agents = choosing(() => ({
    agent: 'claude',
    chat: { reply },
    prd: { write: async () => next() },
  }));
  const prds = new RequestPrdService(
    requests,
    new ProductDefinitionService(new SqliteProductDefinitionRepository(database)),
    team,
    chats,
    new SqliteRequestPrdRepository(database),
    agents,
  );
  const place = new Place('shop', 'maker', root);
  chat = new RequestChatService(requests, chats, agents, prds, team, NO_MAC, place);
  repository = new SqliteTaskRepository(database);
  tasks = new TaskService(repository, team, requests, chat, prds, place, ALL_ON);
  deploys = new RequestDeployService(requests, team, tasks);
  id = requests.open({ id: 'a', label: '공유', idea: '보내고 싶어요.', ...FROM_IDEA }).id;
  next = () => PRD;
  await talked('친구에게요');
});
afterEach(() => rmSync(root, { recursive: true }));

/** 말을 걸고 답과 PRD가 나올 때까지 기다려요. */
async function talked(text: string): Promise<void> {
  chat.say(id, { text });
  await answered();
}
async function answered(): Promise<void> {
  answer();
  await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
  await new Promise((resolve) => setImmediate(resolve));
}
const listed = (): TaskResponse[] => tasks.list().toSorted(byTurn);
const states = (): string[] => listed().map(({ state }) => state);
const first = (): TaskResponse => listed()[0];

/** 컨펌할 때 정해져서 저장소에 바로 적어요. */
function joined(...members: string[]): void {
  database.run('UPDATE feature_request SET participants = ?', JSON.stringify(members));
}
/** 민지를 팀에 더하고 함께 확정하게 해요. */
function minji(roles: string[] = []): string {
  const { id: member } = team.addMember({ name: '민지', roles, manages: false });
  joined(MANAGER, member);
  return member;
}
/** 다른 사람은 아직 서버에 들어올 수 없어서 저장소에 바로 적어요. */
function votes(member: string, note?: string): void {
  const { id: task } = first();
  const saved = repository.findAll().find((item) => item.id === task)!;
  const vote = { member, roles: [], approve: true, note, createdAt: 9e9 };
  repository.save({ ...saved, votes: [...saved.votes, vote] });
}
const me = (): string => team.find().members[0].name;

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

describe('PRD 확정', () => {
  it('즉시 배포를 바꾸면 앞의 확정을 거두고 새로 올리고, 모두 확정한 뒤에는 바꾸지 못해요', () => {
    minji();
    tasks.decide(first().id, { approve: true });
    const before = first();
    expect(deploys.choose(id, { deployNow: false }).deployNow).toBe(false);
    expect(first()).toEqual(before);
    expect(deploys.choose(id, { deployNow: true })).toEqual({ deployNow: true, blocked: undefined });
    expect(first()).toMatchObject({ state: 'waiting', votes: [], prdVersion: before.prdVersion });
    expect(first().id).not.toBe(before.id);
    joined(MANAGER);
    tasks.decide(first().id, { approve: true });
    expect(deploys.find(id).blocked).toBe('PRD를 확정한 뒤에는 바꿀 수 없어요.');
    expect(() => deploys.choose(id, { deployNow: false })).toThrow(ConflictException);
    expect(() => deploys.choose(id, {})).toThrow(BadRequestException);
  });

  it('참여자가 아니면 즉시 배포를 바꾸지 못해요', () => {
    joined(minji());
    expect(() => deploys.choose(id, { deployNow: true })).toThrow('참여자만 바꿀 수 있어요.');
  });

  it('PRD를 다 정하면 참여자에게 올라오고, 받아들이면 누가 결정했는지 남아요', () => {
    expect(first()).toMatchObject({
      kind: 'prd',
      topic: 'PRD 확정',
      requestId: id,
      label: '공유',
      state: 'waiting',
      needs: [{ label: me(), count: 1, done: 0 }],
      mine: true,
      blocked: undefined,
    });
    expect(tasks.decide(first().id, { approve: true })).toMatchObject({
      state: 'approved',
      mine: false,
      votes: [{ member: MANAGER, name: me(), roles: ['CEO', 'CTO', 'CFO'], approve: true }],
    });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
  });

  it('참여자가 모두 받아들여야 끝나요. 기다리던 사람이 팀에서 나가면 다시 눌러 끝내요', () => {
    const member = minji();
    expect(tasks.decide(first().id, { approve: true })).toMatchObject({
      state: 'waiting',
      needs: [
        { label: me(), done: 1 },
        { label: '민지', done: 0 },
      ],
      mine: false,
    });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow('다른 사람을 기다리고 있어요');
    team.removeMember(member);
    expect(first()).toMatchObject({ mine: true, blocked: undefined });
    expect(tasks.decide(first().id, { approve: true })).toMatchObject({ state: 'approved', votes: [{}] });
  });

  it('바로 시작한 작업은 참여자가 정한 수만큼 모이고 모두 확정해야 끝나요', () => {
    const { id: member } = team.addMember({ name: '민지', roles: [], manages: false });
    team.editIdeaQuorum({ count: 2 });
    expect(first().blocked).toBeUndefined();
    database.run('UPDATE feature_request SET direct = 1');
    expect(first().blocked).toBe('참여자가 1명 더 있어야 확정할 수 있어요.');
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
    joined(MANAGER, member);
    expect(tasks.decide(first().id, { approve: true }).state).toBe('waiting');
  });

  it('참여자가 아니면 결정하지 못해요', () => {
    joined(minji());
    const blocked = '참여자만 결정할 수 있어요: 민지';
    expect(first()).toMatchObject({ mine: false, blocked });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(new ForbiddenException(blocked));
  });

  it('참여자가 모두 팀에서 나가면 관리자가 이어받아 확정해요', () => {
    const member = minji();
    joined(member);
    team.removeMember(member);
    expect(deploys.find(id).blocked).toBeUndefined();
    expect(first()).toMatchObject({ mine: true, needs: [{ label: me() }] });
    expect(tasks.decide(first().id, { approve: true }).state).toBe('approved');
  });

  it('이어받을 관리자도 없으면 관리자를 기다려요', () => {
    joined('gone');
    const teams = new SqliteTeamRepository(new SharedDatabase(join(root, 'shared.db')));
    const { members, ...rules } = teams.latest('shop');
    teams.add('shop', { ...rules, members: [{ ...members[0], manages: false }] }, MANAGER);
    expect(first()).toMatchObject({
      needs: [{ label: '관리자', count: 1, done: 0 }],
      waited: '관리자',
      progress: 0,
      mine: false,
      blocked: '관리자만 결정할 수 있어요.',
    });
  });

  it('돌려보내면 고칠 것을 에이전트에게 말하고, 고친 PRD로 다시 올라와요', async () => {
    const { id: before } = first();
    expect(() => tasks.decide(before, { approve: false, note: ' ' })).toThrow(BadRequestException);
    expect(tasks.decide(before, { approve: false, note: '한 명만요' }).state).toBe('returned');
    expect(first()).toMatchObject({ state: 'returned', doing: 'AI가 대화를 PRD에 반영하고 있어요.' });
    expect(chat.find(id).messages.at(-1)).toMatchObject({ author: 'person', text: '한 명만요' });
    next = () => FASTER;
    await answered();
    expect(states()).toEqual(['waiting', 'returned']);
    expect(listed().map(({ prd, doing }) => [prd?.excluded, doing])).toEqual([
      [FASTER.excluded, undefined],
      [undefined, undefined],
    ]);
    expect(first().id).not.toBe(before);
  });

  it('묻기만 해서 PRD가 그대로면 앞의 결정이 남고, 내용이 바뀌면 처음부터 다시 받아요', async () => {
    minji();
    tasks.decide(first().id, { approve: true });
    await talked('한 명은 왜예요?');
    expect(first()).toMatchObject({ state: 'waiting', votes: [{ approve: true }] });
    next = () => FASTER;
    await talked('여러 명에게 보내기는 빼요');
    expect(listed()).toMatchObject([{ state: 'waiting', votes: [] }]);
    next = () => ({ ...PRD, open: ['언제요?'] });
    await talked('다시 생각해요');
    expect(listed()).toEqual([]);
  });

  it('거둔 결정을 물으면 끝났더라도 새로 올라온 것을 내놓고, 아직 없으면 까닭과 함께 거둔 것을 내놓아요', async () => {
    const { id: before } = first();
    next = () => ({ ...PRD, open: ['언제요?'] });
    await talked('다시 생각해요');
    expect(tasks.find(before)).toMatchObject({
      id: before,
      state: 'withdrawn',
      blocked: 'PRD가 바뀌어서 이 결정은 취소됐어요. PRD를 마저 정하면 결정할 일에 다시 추가돼요.',
    });
    next = () => FASTER;
    await talked('내일이요');
    expect(first().id).not.toBe(before);
    expect(tasks.find(before)).toEqual(first());
    expect(tasks.find(before).prd).toMatchObject({
      excluded: FASTER.excluded,
      place: { label: '사진 › 공유' },
    });
    const { id: renewed } = tasks.decide(first().id, { approve: true });
    expect(tasks.find(before)).toMatchObject({ id: renewed, state: 'approved', blocked: undefined });
    expect(() => tasks.find('none')).toThrow(NotFoundException);
  });

  it('요청을 물으면 내 확정을 기다리는 것만 내놓아요', () => {
    minji();
    expect(tasks.waitingIn(id)).toEqual([first()]);
    tasks.decide(first().id, { approve: true });
    expect(tasks.waitingIn(id)).toEqual([]);
    expect(() => tasks.waitingIn('none')).toThrow(NotFoundException);
    expect(() => tasks.waitingIn(undefined)).toThrow(BadRequestException);
  });

  it('확정한 뒤에 이야기를 더 나눠도 PRD가 그대로면 다시 묻지 않아요', async () => {
    tasks.decide(first().id, { approve: true });
    await talked('고마워요');
    expect(states()).toEqual(['approved']);
  });

  it('참여자가 모두 확정했을 때만 알리고, 그 뒤에 정할 것이 생기면 쓰는 중으로 돌아가요', async () => {
    const settled: string[] = [];
    tasks.settled.subscribe((requestId) => settled.push(requestId));
    const member = minji();
    tasks.decide(first().id, { approve: true });
    expect([settled, tasks.prdStage(id)]).toEqual([[], 'deciding']);
    team.removeMember(member);
    tasks.decide(first().id, { approve: true });
    expect([settled, tasks.prdStage(id)]).toEqual([[id], 'settled']);
    next = () => ({ ...PRD, open: ['언제요?'] });
    await talked('다시 생각해요');
    expect(tasks.prdStage(id)).toBe('drafting');
  });

  it('PRD를 고치는 동안에는 알리고, 고치지 못하면 옛 내용으로 결정하지 못하게 해요', async () => {
    let fail!: (reason: Error) => void;
    next = () => new Promise((_, reject) => (fail = reject));
    await talked('여러 명에게 보내기는 빼요');
    expect(first().blocked).toBe('AI가 대화를 PRD에 반영하고 있어요. 마치면 결정할 수 있어요.');
    fail(new Error('로그인해요'));
    await vi.waitFor(() => expect(first().blocked).toContain('반영하지 못했어요'));
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
  });

  it('에이전트가 답하는 동안에는 결정하지 못해요', async () => {
    chat.say(id, { text: '잠깐요' });
    expect(first()).toMatchObject({
      mine: true,
      blocked: expect.stringContaining('AI가 대화를 PRD에 반영하고 있어요'),
    });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
    await answered();
    expect(first().blocked).toBeUndefined();
  });

  it('마지막 말에 답을 받지 못했으면 PRD를 확정할 수 없고, 답을 다시 받으면 확정할 수 있어요', async () => {
    const member = minji();
    acting.run({ member }, () => {
      tasks.decide(first().id, { approve: true });
      chat.say(id, { text: '이건 만들지 말아 주세요' });
    });
    const blocked = 'AI가 마지막 메시지에 답하지 못했어요. 대화에서 답변을 다시 받으면 결정할 수 있어요.';
    const refused = (): void => {
      expect(first()).toMatchObject({ mine: true, blocked });
      expect(() => tasks.decide(first().id, { approve: true })).toThrow(new ConflictException(blocked));
    };
    stop();
    await vi.waitFor(() => expect(chat.find(id).state).toBe('stopped'));
    refused();
    chat.ask(id);
    chat.cancel(id);
    refused();
    chat.ask(id);
    await answered();
    expect(tasks.decide(first().id, { approve: true }).state).toBe('approved');
  });

  it('PRD와 답이 모두 멈췄으면 답부터 다시 받게 하고, 답을 받으면 둘 다 풀려요', async () => {
    next = () => Promise.reject(new Error('로그인해요'));
    await talked('여러 명에게 보내기는 빼요');
    await vi.waitFor(() => expect(first().blocked).toContain('‘다시 쓰기’를 눌러 반영하면'));
    chat.say(id, { text: '아니에요' });
    stop();
    await vi.waitFor(() => expect(first().blocked).toContain('대화에서 답변을 다시 받으면'));
    next = () => PRD;
    chat.ask(id);
    await answered();
    expect(first().blocked).toBeUndefined();
  });
});

describe('역할에게 넘긴 물음', () => {
  beforeEach(async () => {
    next = () => ({ ...PRD, asks: [ASK] });
    await talked('돈은 어떻게 하죠?');
  });

  it('PRD 확정을 거두고 물음을 올려요. 이야기를 더 나눠도 한 번만 올려요', async () => {
    await talked('또 있나요?');
    expect(listed()).toMatchObject([
      {
        kind: 'ask',
        topic: '비즈니스 결정',
        ask: ASK,
        state: 'waiting',
        needs: [{ label: 'CEO' }],
        mine: true,
      },
    ]);
  });

  it('답하면 PRD에 붙이고 에이전트에게 말한 뒤, PRD 확정을 올려요', async () => {
    const { id: asked } = first();
    expect(() => tasks.decide(asked, { approve: true })).toThrow('답을 적어 주세요.');
    expect(tasks.decide(asked, { approve: true, note: '무료요' })).toMatchObject({
      state: 'approved',
      doing: 'AI가 대화를 PRD에 반영하고 있어요.',
    });
    expect(chat.find(id).messages.at(-1)?.text).toBe(
      '비즈니스 결정의 답이 나왔어요.\n\n돈을 받나요?\n→ 무료요',
    );
    await answered();
    expect(listed()).toMatchObject([
      { kind: 'prd', prd: { answered: [{ question: ASK.question, answer: '무료요' }] } },
      { kind: 'ask', state: 'approved' },
    ]);
  });

  it('역할이 정할 일이 아니면 까닭을 적어 대화로 돌려보내요', async () => {
    next = () => ({ ...PRD, open: [ASK.question] });
    tasks.decide(first().id, { approve: false, note: '작은 일이에요' });
    expect(chat.find(id).messages.at(-1)?.text).toContain(
      '비즈니스 결정에 답하지 않고 이 대화에서 정하기로 했어요.',
    );
    await answered();
    expect(states()).toEqual(['returned']);
  });

  it('맡은 역할만 답해요. 맡던 결정이 지워지면 참여자가 답해요', () => {
    const dev = team.addRole({ label: '개발' }).roles[3].id;
    minji([dev]);
    team.editPolicy('business', { label: '비즈니스', when: '돈', needs: [{ role: dev, count: 1 }] });
    const blocked = '개발 역할을 맡은 사람만 결정할 수 있어요.';
    expect(first()).toMatchObject({ mine: false, blocked });
    expect(tasks.waitingIn(id)).toEqual([first()]);
    expect(() => tasks.decide(first().id, { approve: true, note: '무료요' })).toThrow(
      new ForbiddenException(blocked),
    );
    team.removePolicy('business');
    expect(first()).toMatchObject({ mine: true, needs: [{ label: me() }, { label: '민지' }] });
  });

  it('답이 이미 다 모였으면 한 번 더 눌러 끝낼 수 있는 역할을 기다려요', () => {
    const dev = team.addRole({ label: '개발' }).roles[3].id;
    const member = minji([dev]);
    team.editPolicy('business', { label: '비즈니스', when: '돈', needs: [{ role: dev, count: 1 }] });
    votes(member, '무료요');
    expect(first()).toMatchObject({ mine: false, waited: '개발', progress: 1 });
  });

  it('함께 정하는 물음은 같은 답에 모여야 끝나고, 다른 답이 나오면 그때 다시 내 차례가 돼요', () => {
    const member = minji();
    led(shared, [...LEADING, { role: 'ceo', person: member }]);
    team.editPolicy('business', { label: '비즈니스', when: '돈', needs: [{ role: 'ceo', count: 2 }] });
    expect(first()).toMatchObject({ waited: 'CEO', progress: 0, proposed: ASK.suggestion });
    expect(turnedAt(first(), MANAGER)).toBe(first().createdAt);
    tasks.decide(first().id, { approve: true, note: '무료요' });
    expect(first()).toMatchObject({ state: 'waiting', mine: false, needs: [{ done: 1 }] });
    votes(member, '유료요');
    expect(first()).toMatchObject({ mine: true, needs: [{ done: 1 }], progress: 0.5, proposed: '유료요' });
    expect(turnedAt(first(), MANAGER)).toBe(9e9);
    expect(tasks.decide(first().id, { approve: true, note: '유료요' }).state).toBe('approved');
    expect(repository.of(id).flatMap(({ replaced }) => replaced)).toMatchObject([
      { member: MANAGER, note: '무료요' },
    ]);
  });
});

describe('구현하다 막힌 물음', () => {
  const STUCK: BuildAsk = { question: '빈 화면은요?', why: 'PRD에 없어요.', suggestion: '비워 둬요.' };
  let settled: string[];

  beforeEach(() => {
    tasks.decide(first().id, { approve: true });
    settled = [];
    tasks.settled.subscribe((requestId) => settled.push(requestId));
    // 만드는 일은 서버가 스스로 해서 시킨 사람이 없어요.
    acting.exit(() => tasks.askFromBuild(id, STUCK));
  });

  it('참여자에게 올라오고, 답하면 PRD 확정을 다시 받지 않고 이어서 만들게 해요', async () => {
    expect(first()).toMatchObject({
      kind: 'ask',
      topic: '구현 중 결정',
      ask: STUCK,
      needs: [{ label: me() }],
    });
    expect(tasks.prdStage(id)).toBe('settled');
    await talked('고마워요');
    const said = chat.find(id).messages.length;
    tasks.decide(first().id, { approve: true, note: '안내를 보여 줘요' });
    expect(settled).toEqual([id]);
    expect(chat.find(id).messages).toHaveLength(said);
    await talked('또 고마워요');
    expect(tasks.prdStage(id)).toBe('settled');
    expect(states()).toEqual(['approved', 'approved']);
  });

  it('기다리는 사이에 PRD가 바뀌었으면 확정까지 받아야 이어서 만들어요', async () => {
    next = () => FASTER;
    await talked('여러 명에게 보내기는 빼요');
    const [asked, prd] = listed();
    expect([asked.kind, prd.kind]).toEqual(['ask', 'prd']);
    tasks.decide(asked.id, { approve: true, note: '안내를 보여 줘요' });
    expect(settled).toEqual([]);
    tasks.decide(prd.id, { approve: true });
    expect(settled).toEqual([id]);
  });

  it('바뀐 PRD의 확정이 아직 올라오지 않았으면, 답해도 확정한 것으로 보지 않아요', async () => {
    next = () => ({ ...FASTER, asks: [ASK] });
    await talked('돈은 받나요?');
    const [stuck, handed] = listed();
    expect([stuck.ask?.question, handed.ask?.question]).toEqual([STUCK.question, ASK.question]);
    tasks.decide(handed.id, { approve: true, note: '무료요' });
    chat.cancel(id);
    tasks.decide(stuck.id, { approve: true, note: '안내를 보여 줘요' });
    expect(tasks.prdStage(id)).toBe('drafting');
    expect(settled).toEqual([]);
  });

  it('돌려보내면 대화에서 정하고, 바뀐 PRD의 확정을 다시 받아요', async () => {
    tasks.decide(first().id, { approve: false, note: '더 이야기해요' });
    expect(chat.find(id).messages.at(-1)?.text).toContain(
      '구현 중 결정에 답하지 않고 이 대화에서 정하기로 했어요.',
    );
    expect(tasks.prdStage(id)).toBe('drafting');
    next = () => FASTER;
    await answered();
    expect(first()).toMatchObject({ kind: 'prd', state: 'waiting' });
    expect(settled).toEqual([]);
  });
});

describe('쉬고 있는 구현의 결정', () => {
  const HELD = '사람이 화면에서 확인할 규칙이 남아 있어요.';
  let resumed: BuildDecision[];

  beforeEach(() => {
    tasks.decide(first().id, { approve: true });
    resumed = [];
    tasks.resumed.subscribe((decision) => resumed.push(decision));
  });

  it('까닭과 함께 한 번만 올라오고, 참여자 한 명만 받아들여도 이어 가요', () => {
    minji();
    const { id: asked } = tasks.askToResume(id, { kind: 'merge', reason: HELD });
    expect(tasks.askToResume(id, { kind: 'merge', reason: HELD }).id).toBe(asked);
    expect(first()).toMatchObject({
      kind: 'merge',
      topic: '확인하고 합치기',
      reason: HELD,
      needs: [{ label: '참여자', count: 1, done: 0 }],
      waited: '참여자',
      mine: true,
    });
    expect(first()).toMatchObject({ prd: undefined, toSee: [] });
    expect(tasks.waitingIn(id)).toEqual([first()]);
    const said = chat.find(id).messages.length;
    expect(tasks.decide(asked, { approve: true })).toMatchObject({ state: 'approved', votes: [{}] });
    expect(resumed).toEqual([{ requestId: id, kind: 'merge', note: undefined }]);
    expect(chat.find(id).messages).toHaveLength(said);
    expect(tasks.askToResume(id, { kind: 'build', reason: '빌드가 깨졌어요' }).id).not.toBe(asked);
    expect(first()).toMatchObject({ topic: '멈춘 구현', reason: '빌드가 깨졌어요' });
  });

  it('기다리는 사이에 까닭이 바뀌면 앞의 것을 거두고 새로 물어요', () => {
    const { id: asked } = tasks.askToResume(id, { kind: 'merge', reason: HELD });
    const { id: moved } = tasks.askToResume(id, {
      kind: 'build',
      reason: '구현하는 Mac이 바뀌어서 처음부터 다시 구현해야 해요.',
    });
    const { id: broken } = tasks.askToResume(id, { kind: 'build', reason: '빌드가 깨졌어요' });
    expect([asked, moved].map((old) => tasks.find(old).id)).toEqual([broken, broken]);
    expect(tasks.waitingIn(id)).toMatchObject([{ id: broken, reason: '빌드가 깨졌어요' }]);
    tasks.decide(broken, { approve: true });
    expect(tasks.find(asked)).toMatchObject({ id: broken, state: 'approved', blocked: undefined });
  });

  it('돌려보내면 적은 것을 대화가 아니라 만드는 쪽에 넘기고, PRD의 확정은 그대로예요', () => {
    const { id: asked } = tasks.askToResume(id, { kind: 'merge', reason: HELD });
    const said = chat.find(id).messages.length;
    expect(() => tasks.decide(asked, { approve: false })).toThrow(BadRequestException);
    const returned = tasks.decide(asked, { approve: false, note: ' 버튼을 더 크게요 ' });
    expect(returned).toMatchObject({ state: 'returned', doing: undefined });
    expect(resumed).toEqual([{ requestId: id, kind: 'merge', note: '버튼을 더 크게요' }]);
    expect(chat.find(id).messages).toHaveLength(said);
    expect(tasks.prdStage(id)).toBe('settled');
  });

  it('참여자가 아니면 누구를 기다리는지 보기만 하고 결정하지 못해요', () => {
    joined(minji());
    const { id: asked } = tasks.askToResume(id, { kind: 'build', reason: '빌드가 깨졌어요' });
    const blocked = '참여자만 결정할 수 있어요.';
    expect(tasks.waitingIn(id)).toMatchObject([{ mine: false, blocked }]);
    expect(() => tasks.decide(asked, { approve: true })).toThrow(new ForbiddenException(blocked));
    expect(resumed).toEqual([]);
  });

  it('역할의 답이 붙은 PRD는 참여자가 다시 확정할 때까지 확정한 것이 아니에요', async () => {
    next = () => ({ ...PRD, asks: [ASK] });
    await talked('돈은 받나요?');
    expect(tasks.prdStage(id)).toBe('drafting');
    tasks.decide(first().id, { approve: true, note: '무료요' });
    expect(tasks.prdStage(id)).toBe('drafting');
    await answered();
    expect(tasks.prdStage(id)).toBe('deciding');
    tasks.decide(first().id, { approve: true });
    expect(tasks.prdStage(id)).toBe('settled');
  });

  it('보고 합칠 결정에는 화면에서 볼 규칙만 붙어요', async () => {
    const seen = { id: 'near-photo', text: '버튼이 사진 옆에 보여요.' };
    next = () => ({ ...PRD, rules: [...PRD.rules, { ...seen, check: 'screen' }] });
    await talked('버튼은 사진 옆에 있어요');
    tasks.decide(first().id, { approve: true });
    expect(tasks.find(tasks.askToResume(id, { kind: 'merge', reason: HELD }).id).toSee).toEqual([seen]);
  });

  it('PRD가 바뀌면 앞의 것으로 만든 것에 대한 결정을 거두고, 이야기만 나눴으면 그대로 둬요', async () => {
    const { id: asked } = tasks.askToResume(id, { kind: 'merge', reason: HELD });
    await talked('고마워요');
    expect(tasks.find(asked).state).toBe('waiting');
    next = () => FASTER;
    await talked('여러 명에게 보내기는 빼요');
    expect(listed()).toMatchObject([{ kind: 'prd', state: 'waiting' }, { kind: 'prd' }]);
    expect(tasks.find(asked)).toEqual(first());
    expect(() => tasks.decide(asked, { approve: true })).toThrow(ConflictException);
  });

  it('서버 구성은 CTO와 CFO가 비용과 바뀐 것을 보고 모두 모여야 확정해요', () => {
    const member = minji();
    const [ceo, cto, cfo] = LEADING;
    led(shared, [ceo, { ...cto, person: member }, { ...cfo, person: member }]);
    const hosting = { plan: { ...PLAN, machines: 2 }, before: PLAN };
    const { id: asked } = tasks.askToResume(id, { kind: 'hosting', hosting });
    expect(tasks.askToResume(id, { kind: 'hosting', hosting }).id).toBe(asked);
    expect(first()).toMatchObject({
      topic: '서버 구성 확정',
      needs: [
        { label: 'CTO', count: 1, done: 0 },
        { label: 'CFO', count: 1, done: 0 },
      ],
      blocked: 'CTO, CFO 역할을 맡은 사람만 결정할 수 있어요.',
      serverPlan: { monthly: '월 약 $13.70', monthlyBefore: '월 약 $8.87' },
    });
    expect(first()).not.toHaveProperty('hosting');
    expect(() => tasks.decide(asked, { approve: true })).toThrow(ForbiddenException);
    led(shared, [ceo, cto, { ...cfo, person: member }]);
    expect(tasks.decide(asked, { approve: true })).toMatchObject({ state: 'waiting', waited: 'CFO' });
    expect(resumed).toEqual([]);
    expect(tasks.isConfirmed(id, hosting.plan)).toBe(false);
    votes(member);
    expect(tasks.decide(asked, { approve: true }).state).toBe('approved');
    expect(resumed).toEqual([{ requestId: id, kind: 'hosting', note: undefined }]);
    expect(tasks.isConfirmed(id, { ...hosting.plan, why: '다르게 적었어요.' })).toBe(true);
    expect(tasks.isConfirmed(id, PLAN)).toBe(false);
  });

  it('기술과 재무를 한 역할이 맡으면 서버 구성에서 그 역할을 한 번만, 더 많은 쪽의 사람 수로 불러요', () => {
    led(shared, [...LEADING, { role: 'ceo', person: minji() }]);
    team.editPolicy('tech', { label: '기술', when: '언제나', needs: [{ role: 'ceo', count: 1 }] });
    team.editPolicy('finance', { label: '재무', when: '언제나', needs: [{ role: 'ceo', count: 2 }] });
    tasks.askToResume(id, { kind: 'hosting', hosting: { plan: PLAN } });
    expect(first().needs).toEqual([{ label: 'CEO', count: 2, done: 0 }]);
  });
});

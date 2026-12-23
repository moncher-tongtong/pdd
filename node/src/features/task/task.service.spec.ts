import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { MemoryProductDefinitionRepository } from '../../infrastructure/memory/memory-product-definition.repository.js';
import { SqliteDatabase } from '../../infrastructure/sqlite/sqlite-database.js';
import { SqliteTaskRepository } from '../../infrastructure/sqlite/sqlite-task.repository.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteRequestChatRepository } from '../../infrastructure/sqlite/sqlite-request-chat.repository.js';
import { SqliteRequestPrdRepository } from '../../infrastructure/sqlite/sqlite-request-prd.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import type { Prd } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { TeamService } from '../team/team.service.js';
import { TaskService } from './task.service.js';
import type { TaskResponse } from './interfaces/task-response.interface.js';

const PRD: Prd = {
  line: { id: 'photo', label: '사진', goal: '사진을 남기고 싶어요.' },
  product: { id: 'share', label: '공유', problem: '혼자만 봐요.' },
  can: '사용자가 친구에게 사진을 보낼 수 있어요.',
  hypothesis: '그래서 사용자가 친구를 데려올 거예요.',
  rules: [{ id: 'one-friend', text: '한 번에 한 명에게 보내요.', check: 'test' }],
  screens: [],
  excluded: [],
  events: [],
  decided: [],
  open: [],
};
const FASTER: Prd = { ...PRD, excluded: ['여러 명에게 보내기'] };

let root: string;
/** 에이전트가 다음에 적을 PRD예요. */
let next: () => Prd | Promise<Prd>;
/** 에이전트가 답을 마치게 해요. */
let answer: () => void;
let team: TeamService;
let chat: RequestChatService;
let tasks: TaskService;
let id: string;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'pdd-task-'));
  const database = new SqliteDatabase(join(root, 'pdd.db'));
  const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  const chats = new SqliteRequestChatRepository(database);
  const prds = new RequestPrdService(
    requests,
    new ProductDefinitionService(new MemoryProductDefinitionRepository()),
    chats,
    new SqliteRequestPrdRepository(database),
    { write: async () => next() },
  );
  const reply = () =>
    new Promise<{ text: string; session: string }>((resolve) => {
      answer = () => resolve({ text: '네', session: 's' });
    });
  chat = new RequestChatService(requests, chats, { reply }, prds);
  team = new TeamService(new SqliteTeamRepository(database));
  tasks = new TaskService(new SqliteTaskRepository(database), team, requests, chat, prds);
  id = requests.open({ id: 'a', label: '공유', idea: '보내고 싶어요.', deployNow: false }).id;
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
const states = (): string[] => tasks.list().map(({ state }) => state);
const first = (): TaskResponse => tasks.list()[0];

/** 개발 역할을 만들고 PRD 확정에 기획과 개발이 모두 있어야 하게 해요. */
function together(): { planner: string; dev: string } {
  const [planner, dev] = team.addRole({ label: '개발' }).roles.map((role) => role.id);
  team.addMember({ name: '민지', roles: [dev] });
  team.editPolicy('prd', { needs: [planner, dev].map((role) => ({ role, count: 1 })) });
  return { planner, dev };
}

describe('사람이 결정할 일', () => {
  it('PRD를 다 정하면 올라오고, 받아들이면 누가 결정했는지 남아요', () => {
    expect(first()).toMatchObject({
      kind: 'prd',
      requestId: id,
      label: '공유',
      state: 'waiting',
      needs: [{ label: '기획', count: 1, done: 0 }],
      mine: true,
      blocked: undefined,
    });
    expect(tasks.decide(first().id, { approve: true })).toMatchObject({
      state: 'approved',
      mine: false,
      votes: [{ member: 'owner', roles: ['기획'], approve: true }],
    });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
  });

  it('돌려보내면 고칠 것을 에이전트에게 말하고, 고친 PRD로 다시 올라와요', async () => {
    const { id: before } = first();
    expect(() => tasks.decide(before, { approve: false, note: ' ' })).toThrow(BadRequestException);
    expect(tasks.decide(before, { approve: false, note: '한 명만요' }).state).toBe('returned');
    expect(first()).toMatchObject({ state: 'returned', doing: 'AI가 이야기를 PRD에 반영하고 있어요.' });
    expect(chat.find(id).messages.at(-1)).toEqual({ author: 'person', text: '한 명만요' });
    next = () => FASTER;
    await answered();
    expect(states()).toEqual(['waiting', 'returned']);
    expect(tasks.list().map(({ prd, doing }) => [prd, doing])).toEqual([
      [FASTER, undefined],
      [undefined, undefined],
    ]);
    expect(first().id).not.toBe(before);
  });

  it('묻기만 해서 PRD가 그대로면 앞의 결정이 남고, 내용이 바뀌면 처음부터 다시 받아요', async () => {
    together();
    tasks.decide(first().id, { approve: true });
    await talked('한 명은 왜예요?');
    expect(first()).toMatchObject({ state: 'waiting', votes: [{ approve: true }] });
    next = () => FASTER;
    await talked('여러 명에게 보내기는 빼요');
    expect(tasks.list()).toMatchObject([{ state: 'waiting', votes: [] }]);
    next = () => ({ ...PRD, open: ['언제요?'] });
    await talked('다시 생각해요');
    expect(tasks.list()).toEqual([]);
  });

  it('확정한 뒤에 이야기를 더 나눠도 PRD가 그대로면 다시 묻지 않아요', async () => {
    tasks.decide(first().id, { approve: true });
    await talked('고마워요');
    expect(states()).toEqual(['approved']);
  });

  it('맡은 역할이 아니면 결정하지 못해요', () => {
    const { planner, dev } = together();
    team.editPolicy('prd', { needs: [{ role: dev, count: 1 }] });
    team.editMember('owner', { name: '나', roles: [planner] });
    const blocked = '개발 역할을 맡은 사람만 결정할 수 있어요.';
    expect(first()).toMatchObject({ mine: false, blocked });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(new ForbiddenException(blocked));
  });

  it('함께 결정하는 일은 모두 받아들여야 끝나요. 역할이 바뀌면 다시 세요', () => {
    const { planner, dev } = together();
    expect(tasks.decide(first().id, { approve: true })).toMatchObject({
      state: 'waiting',
      needs: [
        { label: '기획', done: 1 },
        { label: '개발', done: 0 },
      ],
      mine: false,
    });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow('다른 사람을 기다리고 있어요');
    team.editMember('owner', { name: '나', roles: [planner, dev] });
    expect(states()).toEqual(['approved']);
  });

  it('PRD를 고치는 동안에는 알리고, 고치지 못하면 옛 내용으로 결정하지 못하게 해요', async () => {
    let fail!: (reason: Error) => void;
    next = () => new Promise((_, reject) => (fail = reject));
    await talked('여러 명에게 보내기는 빼요');
    expect(first().blocked).toBe('AI가 이야기를 PRD에 반영하고 있어요. 마치면 결정할 수 있어요.');
    fail(new Error('로그인해요'));
    await vi.waitFor(() => expect(first().blocked).toContain('옮겨 적지 못했어요'));
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
  });

  it('에이전트가 답하는 동안에는 결정하지 못해요', async () => {
    chat.say(id, { text: '잠깐요' });
    expect(first()).toMatchObject({
      mine: true,
      blocked: expect.stringContaining('AI가 이야기를 PRD에 반영하고 있어요'),
    });
    expect(() => tasks.decide(first().id, { approve: true })).toThrow(ConflictException);
    await answered();
    expect(first().blocked).toBeUndefined();
  });
});

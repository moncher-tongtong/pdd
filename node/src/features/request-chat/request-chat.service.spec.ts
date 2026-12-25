import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteRequestChatRepository } from '../../infrastructure/sqlite/sqlite-request-chat.repository.js';
import { choosing, FROM_IDEA, MANAGER, NO_MAC } from '../../../test/base.js';
import { Place } from '../../place.js';
import type { Assignment } from '../agent/interfaces/agents.interface.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { Prd } from '../request-prd/entities/request-prd.entity.js';
import type { RequestPrdResponse } from '../request-prd/interfaces/request-prd-response.interface.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { LinkedMac } from '../runner/interfaces/mac.interface.js';
import { TeamService } from '../team/team.service.js';
import { ChatAgent } from './interfaces/chat-agent.interface.js';
import type { ChatTurn } from './interfaces/chat-agent.interface.js';
import { RequestChatService } from './request-chat.service.js';

/** 테스트가 정한 때에 답해요. */
class FakeAgent extends ChatAgent {
  readonly turns: ChatTurn[] = [];
  write!: (text: string) => void;
  finish!: (text: string) => void;
  fail!: (reason: string) => void;

  reply(turn: ChatTurn, onText: (text: string) => void): Promise<{ text: string; session: string }> {
    this.turns.push(turn);
    this.write = onText;
    return new Promise((resolve, reject) => {
      this.finish = (text) => resolve({ text, session: 'first' });
      this.fail = (reason) => reject(new Error(reason));
    });
  }
}

let root: string;
let agent: FakeAgent;
/** 지금 고른 에이전트예요. */
let chosen: Assignment;
/** PRD를 다시 적으라고 한 요청이에요. */
let rewritten: string[];
/** 지금 붙어 있는 PRD예요. */
let prd: Partial<RequestPrdResponse>;
/** 에이전트에게 보여 줄, 적은 그대로의 PRD예요. */
let latest: Prd | undefined;
/** 지금 서버를 부른 사람이에요. */
let me: string;
/** 사람마다 지금 쓰는 이름이에요. */
let names: Record<string, string>;
/** 시킨 사람의 일을 할 Mac이에요. */
let mac: LinkedMac | undefined;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-chat-'));
  agent = new FakeAgent();
  chosen = { agent: 'claude', options: { guides: [] } };
  rewritten = [];
  prd = { state: 'new', left: [], waiting: [] };
  latest = undefined;
  me = MANAGER;
  mac = { id: 'one', person: MANAGER, name: '맥북', online: true };
  names = { [MANAGER]: '나', harin: '나' };
});
afterEach(() => rmSync(root, { recursive: true }));

function started(): { requests: FeatureRequestService; chat: RequestChatService } {
  const database = new ProjectDatabase(join(root, 'pdd.db'));
  const requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  return {
    requests,
    chat: new RequestChatService(
      requests,
      new SqliteRequestChatRepository(database),
      choosing(() => ({ ...chosen, chat: agent })),
      {
        begin: (id: string) => void rewritten.push(id),
        find: () => prd,
        standing: () => prd,
        latest: () => latest,
        forget: () => {},
      } as unknown as RequestPrdService,
      Object.assign(Object.create(TeamService.prototype) as TeamService, {
        find: () => ({ me }),
        name: (id: string) => names[id],
        team: () => ({ policies: [] }),
      }),
      { ...NO_MAC, linked: () => mac },
      new Place('shop', 'maker', root),
    ),
  };
}

function requested(): { id: string; chat: RequestChatService } {
  const { requests, chat } = started();
  const { id } = requests.open({ id: 'a', label: '공유', idea: '사진을 보내고 싶어요.', ...FROM_IDEA });
  return { id, chat };
}

describe('요청을 두고 나누는 대화', () => {
  it('답을 받을 때마다 PRD를 다시 적게 하고, 답을 마치지 못했으면 그대로 둬요', async () => {
    const { id, chat } = requested();
    chat.ask(id);
    agent.fail('로그인해요');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('new'));
    expect(rewritten).toEqual([]);
    chat.ask(id);
    agent.finish('누구에게 보내요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    expect(rewritten).toEqual([id]);
  });

  it('에이전트가 먼저 묻고, 쓰는 만큼 보여 주고, 서버를 다시 띄워도 이어 가요', async () => {
    const { id, chat } = requested();
    expect(chat.find(id)).toEqual({ state: 'new', messages: [] });

    expect(chat.ask(id)).toMatchObject({ state: 'replying', messages: [] });
    agent.write('누구');
    expect(chat.find(id)).toMatchObject({ state: 'replying', messages: [{ author: 'agent', text: '누구' }] });
    agent.finish('누구에게 보내요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));

    const { chat: restarted } = started();
    expect(restarted.say(id, { text: ' 친구요 ' }).state).toBe('replying');
    const messages = [
      { author: 'agent', text: '누구에게 보내요?' },
      { author: 'person', text: '친구요' },
    ];
    expect(agent.turns[1]).toMatchObject({ request: { id, label: '공유' }, messages, session: 'first' });
  });

  it('이름을 바꾸면 앞서 한 말에도 새 이름이 나오고, 이름이 같은 다른 사람의 말과 섞지 않아요', async () => {
    const { id, chat } = requested();
    chat.say(id, { text: '친구요' });
    agent.finish('몇 명이요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    const mine = (): boolean[] => chat.find(id).messages.map((message) => message.mine);
    names[MANAGER] = '폴';
    expect(mine()).toEqual([true, false]);
    me = 'harin';
    expect(mine()).toEqual([false, false]);
    expect(chat.find(id).messages.map(({ name }) => name)).toEqual(['폴', undefined]);
    chat.say(id, { text: '한 명이요' });
    expect(agent.turns[1].messages).toMatchObject([{ name: '폴' }, { author: 'agent' }, { name: '나' }]);
  });

  it('PRD를 적고 있으면 알리고, 에이전트에게는 지금 PRD를 보여 줘요', () => {
    const { id, chat } = requested();
    latest = { rules: [], screens: [], excluded: [], events: [], decided: [], asks: [], open: [] };
    prd = {
      state: 'writing',
      writingSince: 5,
      left: ['구현하면 무엇이 달라질지'],
      waiting: ['돈을 받나요?'],
    };
    expect(chat.say(id, { text: '친구요' }).writingPrdSince).toBe(5);
    expect(agent.turns[0]).toMatchObject({
      prd: latest,
      left: ['구현하면 무엇이 달라질지', '결정을 기다려요: 돈을 받나요?'],
    });
  });

  it('답을 마치지 못하면 까닭을 알리고, 다시 받을 때는 대화를 처음부터 들려줘요', async () => {
    const { id, chat } = requested();
    chat.ask(id);
    agent.finish('누구에게 보내요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    chat.say(id, { text: '친구요' });
    agent.write('그럼');
    agent.fail('로그인해요');
    expect(chat.stoppedAt(id)).toBeUndefined();
    await vi.waitFor(() => expect(chat.find(id)).toMatchObject({ state: 'stopped', problem: '로그인해요' }));
    expect(chat.stoppedAt(id)).toBeCloseTo(Date.now() / 1000, -1);
    expect(started().chat.stoppedAt(id)).toBeUndefined();
    expect(chat.find(id).messages).toHaveLength(2);

    expect(chat.ask(id)).toMatchObject({ state: 'replying' });
    expect(agent.turns[2].session).toBeUndefined();
    expect(agent.turns[2].messages).toHaveLength(2);
  });

  it('에이전트나 모델, 깊이, 항상 알려 줄 것을 바꾸면 앞의 자리를 넘기지 않고 대화를 처음부터 들려줘요', async () => {
    const { id, chat } = requested();
    const answered = async (): Promise<void> => {
      agent.finish('누구에게 보내요?');
      await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    };
    chat.ask(id);
    for (const next of [
      { agent: 'codex', options: { guides: [] } },
      { agent: 'codex', options: { model: 'gpt', guides: [] } },
      { agent: 'codex', options: { model: 'gpt', effort: 'high', guides: [] } },
      { agent: 'codex', options: { model: 'gpt', effort: 'high', guides: ['영어로 답해요.'] } },
      { agent: 'codex', options: { model: 'gpt', effort: 'high', guides: [] } },
    ] satisfies Assignment[]) {
      chosen = next;
      await answered();
      chat.say(id, { text: '친구요' });
      expect(agent.turns.at(-1)!.session).toBeUndefined();
      expect(agent.turns.at(-1)!.messages).toHaveLength(agent.turns.length * 2 - 2);
      await answered();
      chat.say(id, { text: '한 명이요' });
      expect(agent.turns.at(-1)!.session).toBe('first');
    }
  });

  it('다른 사람이 말하면 그 사람의 Mac에는 앞의 자리가 없어서, 대화를 처음부터 들려줘요', async () => {
    const { id, chat } = requested();
    const answered = async (): Promise<void> => {
      agent.finish('누구에게 보내요?');
      await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    };
    chat.ask(id);
    await answered();
    mac = { id: 'one', person: 'harin', name: '하린의 맥북', online: true };
    me = 'harin';
    chat.say(id, { text: '친구요' });
    expect(agent.turns[1].session).toBeUndefined();
    await answered();
    chat.say(id, { text: '한 명이요' });
    expect(agent.turns[2].session).toBe('first');
  });

  it('요청을 지우면 쓰던 답을 멈추고, 늦게 와도 적지 않아요', async () => {
    const { requests, chat } = started();
    const { id } = requests.open({ id: 'a', label: '공유', idea: '사진을 보내고 싶어요.', ...FROM_IDEA });
    chat.ask(id);
    chat.forget(id);
    requests.remove(id);
    agent.finish('늦은 답');
    await new Promise((resolve) => setImmediate(resolve));
    requests.open({ id, label: '공유', idea: '보내고 싶어요.', ...FROM_IDEA });
    expect(chat.find(id)).toMatchObject({ state: 'new', messages: [], problem: undefined });
  });

  it('답을 취소하면 하던 말은 남고, 늦게 온 답은 버려요', async () => {
    const { id, chat } = requested();
    chat.ask(id);
    agent.finish('누구에게 보내요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    expect(() => chat.cancel(id)).toThrow(ConflictException);
    chat.say(id, { text: '친구요' });
    agent.write('그럼');
    const late = agent.finish;
    const canceled = chat.cancel(id);
    expect(canceled).toMatchObject({ state: 'stopped', problem: 'AI의 답변을 멈췄어요.' });
    expect(canceled.messages).toHaveLength(2);
    chat.say(id, { text: '아니, 가족이요' });
    late('늦은 답');
    agent.finish('가족 모두에게요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    expect(chat.find(id).messages.map(({ text }) => text)).toEqual([
      '누구에게 보내요?',
      '친구요',
      '아니, 가족이요',
      '가족 모두에게요?',
    ]);
    expect(agent.turns[2].session).toBeUndefined();
  });

  it('답을 쓰는 동안에는 새 말을 받지 않고, 답할 말이 없으면 답을 받지 않아요', async () => {
    const { id, chat } = requested();
    chat.ask(id);
    expect(() => chat.say(id, { text: '잠깐' })).toThrow(ConflictException);
    expect(() => chat.ask(id)).toThrow(ConflictException);
    agent.finish('누구에게 보내요?');
    await vi.waitFor(() => expect(chat.find(id).state).toBe('ready'));
    expect(() => chat.ask(id)).toThrow(ConflictException);
    expect(chat.find(id).messages).toHaveLength(1);
  });

  it('빈 말과 없는 요청은 받지 않아요', () => {
    const { id, chat } = requested();
    for (const form of [undefined, {}, { text: ' ' }]) {
      expect(() => chat.say(id, form)).toThrow(BadRequestException);
    }
    expect(() => chat.find('none')).toThrow(NotFoundException);
    expect(agent.turns).toEqual([]);
  });
});

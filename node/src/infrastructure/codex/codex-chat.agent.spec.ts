import { FROM_IDEA } from '../../../test/base.js';
import { fakeCodex, recorded } from '../../../test/fake-codex.js';
import type { FakeCodex } from '../../../test/fake-codex.js';
import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { CodexChatAgent } from './codex-chat.agent.js';

const TURN: ChatTurn = {
  left: [],
  policies: [],
  request: {
    id: 'a',
    label: '하루 목표',
    idea: '목표를 정해요.',
    deployNow: true,
    ...FROM_IDEA,
    createdAt: 1,
  },
  messages: [
    { author: 'agent', text: '몇 잔이요?' },
    { author: 'person', text: '여덟 잔이요' },
  ],
};
const ANSWER = `지금 앱은 물을 마실 때마다 한 잔씩 세요.
하루 목표는 어떤 단위로 정할까요?
1. 잔 수 (추천) 지금 세는 방식과 같아요.
2. 밀리리터(mL)`;

interface Sent {
  method: string;
  params: Record<string, unknown>;
}

describe('Codex와 나누는 대화', () => {
  let codex: FakeCodex;
  let written: string[];
  beforeEach(() => {
    codex = fakeCodex();
    codex.say(recorded('chat'));
    written = [];
  });
  afterEach(() => codex.remove());

  const reply = (
    turn: ChatTurn = TURN,
    { signal } = new AbortController(),
    options: AgentOptions = { guides: [] },
  ): Promise<{ text: string; session: string }> =>
    new CodexChatAgent(codex.folder, options).reply(turn, (text) => written.push(text), signal);
  const sent = (): Sent[] =>
    codex
      .received('stdin')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Sent);

  it('쓰는 만큼 알리고, 코드를 읽기 전에 한 말은 답에 넣지 않아요', async () => {
    expect(await reply()).toEqual({ text: ANSWER, session: 'thread-1' });
    expect(written.slice(0, 2)).toEqual(['지', '지금']);
    expect(written).toContain('지금 앱이 물을 어떤 단위로 세는지 먼저 확인할게요.');
    expect(written.at(-1)).toBe(ANSWER);
  });

  it('앱을 읽기만 하게 하고, 이 컴퓨터에 이어 둔 MCP 서버는 이름마다 꺼요', async () => {
    await reply();
    expect(sent().map(({ method }) => method)).toEqual([
      'initialize',
      'initialized',
      'config/read',
      'thread/start',
      'turn/start',
    ]);
    expect(sent()[3].params).toMatchObject({
      cwd: codex.folder,
      permissions: 'pdd',
      approvalPolicy: 'never',
      developerInstructions: expect.stringContaining('기획자'),
      config: {
        mcp_servers: { docs: { enabled: false } },
        permissions: { pdd: { filesystem: { ':minimal': 'read', ':project_roots': 'read' } } },
      },
    });
    expect(JSON.stringify(sent()[4].params)).toContain('몇 잔이요?');
  });

  it('이어 갈 때는 새로 한 말만 보내고, 할 수 있는 일은 다시 정해 줘요', async () => {
    await reply({ ...TURN, session: 'thread-1' });
    expect(sent()[3]).toMatchObject({
      method: 'thread/resume',
      params: { threadId: 'thread-1', permissions: 'pdd', approvalPolicy: 'never' },
    });
    expect(JSON.stringify(sent()[4].params)).toContain('여덟 잔이요');
    expect(JSON.stringify(sent()[4].params)).not.toContain('몇 잔이요?');
  });

  it('고른 모델과 깊이로 답하고, 항상 지킬 것은 맨 뒤에 알려요', async () => {
    await reply();
    expect(sent()[4].params).toMatchObject({ effort: 'medium' });
    expect(sent()[4].params).not.toHaveProperty('model');
    await reply(TURN, new AbortController(), { model: 'gpt', effort: 'low', guides: ['짧게 답해요.'] });
    expect(sent()[4].params).toMatchObject({
      model: 'gpt',
      effort: 'low',
      input: [{ text: expect.stringMatching(/여덟 잔이요[^]*짧게 답해요\.$/) }],
    });
  });

  it('이어 가던 자리가 없어졌거나 답을 마치지 못하면 Codex가 말한 까닭으로 실패해요', async () => {
    const lines = recorded('chat').split('\n');
    const gone = JSON.stringify({ id: 'thread/start', error: { code: -32600, message: 'no rollout found' } });
    codex.say([...lines.slice(0, 2), gone, ''].join('\n'));
    await expect(reply()).rejects.toThrow('Codex가 답을 마치지 못했어요.\nno rollout found');
    const turn = { status: 'failed', error: { message: '한도를 다 썼어요' } };
    const failed = JSON.stringify({ method: 'turn/completed', params: { turn } });
    codex.say([...lines.slice(0, 4), failed, ''].join('\n'));
    await expect(reply()).rejects.toThrow('한도를 다 썼어요');
  });

  it('앱 폴더만 읽게 하지 못한 Codex에게는 말하지 않아요', async () => {
    const lines = recorded('chat').split('\n');
    const ignored = JSON.stringify({ id: 'thread/start', result: { thread: { id: 'thread-1' } } });
    codex.say([...lines.slice(0, 2), ignored, ''].join('\n'));
    await expect(reply()).rejects.toThrow('AI가 앱 폴더만 읽게 제한할 수 없어요.');
    expect(sent().map(({ method }) => method)).not.toContain('turn/start');
  });

  it('취소하면 답을 기다리지 않고 꺼요', async () => {
    codex.say(recorded('chat').split('\n').slice(0, 9).join('\n').concat('\n'));
    const abort = new AbortController();
    const replied = reply(TURN, abort);
    abort.abort();
    await expect(replied).rejects.toThrow('Codex가 답을 마치지 못했어요.');
  });
});

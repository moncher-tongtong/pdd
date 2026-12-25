import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { FROM_IDEA } from '../../../test/base.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';

const TURN: ChatTurn = {
  left: [],
  policies: [{ id: 'business', label: '비즈니스', when: '돈을 받는 것', needs: [] }],
  request: {
    id: 'a',
    label: '공유',
    idea: '사진을 보내고 싶어요.',
    deployNow: true,
    ...FROM_IDEA,
    createdAt: 1,
  },
  messages: [
    { author: 'agent', text: '누구에게 보내요?' },
    { author: 'person', text: '친구요' },
  ],
};

const SIGNAL = new AbortController().signal;

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-claude-'));
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true });
});

/** `claude` 대신 받은 것을 적어 두고 정한 줄을 내놓는 명령을 깔아요. */
function install(lines: object[], complaint = ''): void {
  writeFileSync(join(root, 'lines'), lines.map((line) => JSON.stringify(line)).join('\n'));
  writeFileSync(
    join(root, 'claude'),
    `#!/bin/sh\necho "$@" > "${root}/args"\ncat > "${root}/stdin"\ncat "${root}/lines"\necho "${complaint}" >&2\n`,
    { mode: 0o755 },
  );
  vi.stubEnv('PATH', `${root}:/bin:/usr/bin`);
}

const agent = (options: AgentOptions = { guides: [] }): ClaudeChatAgent => new ClaudeChatAgent(root, options);

const start = { type: 'stream_event', event: { type: 'message_start' } };
const delta = (text: string): object => ({
  type: 'stream_event',
  event: { type: 'content_block_delta', delta: { type: 'text_delta', text } },
});
const result = { type: 'result', is_error: false, result: '좋아요. 언제요?', session_id: 'next' };
const received = (name: string): string => readFileSync(join(root, name), 'utf8');

describe('Claude와 나누는 대화', () => {
  it('쓰는 만큼 알리고, 코드를 읽기 전에 한 말은 답에 넣지 않아요', async () => {
    install([start, delta('코드를 볼게요.'), start, delta('좋아요.'), delta(' 언제요?'), result]);
    const written: string[] = [];
    const answer = await agent().reply(TURN, (text) => written.push(text), SIGNAL);
    expect(answer).toEqual({ text: '좋아요. 언제요?', session: 'next' });
    expect(written).toEqual(['코드를 볼게요.', '좋아요.', '좋아요. 언제요?']);
  });

  it('처음에는 요청과 대화를 들려주고, 이어 갈 때는 새로 한 말만 보내요', async () => {
    install([result]);
    await agent().reply(TURN, () => {}, SIGNAL);
    for (const told of ['사진을 보내고 싶어요.', '누구에게 보내요?', '친구요']) {
      expect(received('stdin')).toContain(told);
    }
    expect(received('args')).not.toContain('--resume');

    await agent().reply({ ...TURN, session: 'first' }, () => {}, SIGNAL);
    expect(received('stdin')).toContain('친구요');
    expect(received('stdin')).not.toContain('누구에게 보내요?');
    expect(received('args')).toContain('--resume first');
  });

  it('이어 갈 때도 지금 PRD를 보여 줘서 이미 적힌 것을 알고 말하게 해요', async () => {
    install([result]);
    const prd = {
      can: '친구에게 보내요.',
      rules: [],
      screens: [],
      excluded: [],
      events: [],
      decided: [],
      asks: [],
      open: [],
    };
    for (const session of [undefined, 'first']) {
      await agent().reply({ ...TURN, session, prd, left: ['구현하면 무엇이 달라질지'] }, () => {}, SIGNAL);
      for (const told of ['친구에게 보내요.', '- 구현하면 무엇이 달라질지'])
        expect(received('stdin')).toContain(told);
    }
  });

  it('담당 역할이 정하는 결정을 처음에도 이어 갈 때도 알려 줘요', async () => {
    install([result]);
    for (const session of [undefined, 'first']) {
      await agent().reply({ ...TURN, session }, () => {}, SIGNAL);
      expect(received('stdin')).toContain('비즈니스: 돈을 받는 것');
    }
    await agent().reply({ ...TURN, policies: [] }, () => {}, SIGNAL);
    expect(received('stdin')).not.toContain('결정할 일');
  });

  it('앱을 읽는 도구만 줘요', async () => {
    install([result]);
    await agent().reply(TURN, () => {}, SIGNAL);
    expect(received('args')).toContain(
      '--strict-mcp-config --no-chrome --restricted --permission-mode dontAsk --tools Read,Glob,Grep --append',
    );
  });

  it('고른 모델과 깊이로 띄우고, 항상 지킬 것은 이어 갈 때도 맨 뒤에 알려요', async () => {
    install([result]);
    const options: AgentOptions = {
      model: 'opus',
      effort: 'max',
      guides: ['짧게 답해요.', '존댓말을 써요.'],
    };
    for (const session of [undefined, 'first']) {
      await agent(options).reply({ ...TURN, session }, () => {}, SIGNAL);
      expect(received('args')).toContain('--model opus --effort max --restricted');
      expect(received('stdin')).toMatch(/친구요[^]*항상 지켜 달라고[^]*짧게 답해요\.\n\n존댓말을 써요\.$/);
    }
    await agent().reply(TURN, () => {}, SIGNAL);
    expect(received('args')).not.toMatch(/--model|--effort/);
    expect(received('stdin')).not.toContain('항상 지켜 달라고');
  });

  it('취소하면 Claude를 바로 꺼요', async () => {
    install([]);
    writeFileSync(join(root, 'claude'), '#!/bin/sh\nexec sleep 60\n', { mode: 0o755 });
    const abort = new AbortController();
    const reply = agent().reply(TURN, () => {}, abort.signal);
    abort.abort();
    await expect(reply).rejects.toThrow('Claude가 답을 마치지 못했어요');
  });

  it('답을 마치지 못하면 Claude가 말한 까닭으로 실패해요', async () => {
    const reply = (): Promise<unknown> => agent().reply(TURN, () => {}, SIGNAL);
    install([{ ...result, is_error: true, result: 'Not logged in' }]);
    await expect(reply()).rejects.toThrow('Not logged in');
    install([], 'unknown option');
    await expect(reply()).rejects.toThrow('unknown option');
    vi.stubEnv('PATH', '/nowhere');
    await expect(reply()).rejects.toThrow('Claude Code를 실행하지 못했어요');
  });
});

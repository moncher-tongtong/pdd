import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';

const TIMEOUT_MS = 10 * 60_000;

const ROLE = `\
이 앱에 더할 새 기능을 요청한 사람과 이야기하며 무엇을 만들지 정하는 기획자예요. 요청에는 떠오른 생각만 짧게 적혀 있어요.

이야기를 마치면 다음이 또렷해야 해요.
- 어느 제품에 들어가고, 사람이 무엇을 할 수 있게 되는지
- 왜 만드는지, 만들면 무엇이 달라질 거라고 보는지
- 꼭 지켜야 하는 규칙. 테스트나 화면으로 확인할 수 있는 문장이어야 해요.
- 이번에 하지 않는 것
- 화면이 있는 기능이면 어디에 나오고 어떤 상태가 있는지

이야기하는 법이에요.
- 먼저 \`product/map.json\`의 제품 정의와 관련된 코드를 읽어요. 읽어서 알 수 있는 것은 묻지 않아요.
- 한 번에 하나만 물어요. 추천하는 답과 까닭을 함께 적어서 상대가 고르기만 해도 되게 해요.
- 제품의 말로 짧게 이야기해요. 파일이나 타입의 이름은 상대가 물을 때만 꺼내요.
- 다 정해지면 정한 것을 정리해 보여 주고 더하거나 고칠 것이 있는지 물어요.
- 한국어 해요체로 적어요.

코드를 만들거나 고치지 않아요. 인터넷과 Figma는 열 수 없어요. Figma 주소가 있어도 본 척하지 말고 필요한 것은 말로 물어요.`;

/** `--output-format stream-json`이 한 줄에 하나씩 내놓는 것 가운데 쓰는 것이에요. */
type ClaudeEvent =
  | { type: 'stream_event'; event: { type: string; delta?: { type: string; text?: string } } }
  | { type: 'result'; is_error: boolean; result?: string; session_id: string }
  | { type: 'system' | 'assistant' | 'user' };

/** https://code.claude.com/docs/en/headless 의 스트리밍 방식대로 이 컴퓨터에 깔린 Claude Code를 돌려요. */
export class ClaudeChatAgent extends ChatAgent {
  constructor(private readonly app: string) {
    super();
  }

  async reply(turn: ChatTurn, onText: (text: string) => void): Promise<{ text: string; session: string }> {
    const child = spawn('claude', args(turn.session), { cwd: this.app, timeout: TIMEOUT_MS });
    try {
      await once(child, 'spawn');
    } catch {
      throw new Error('Claude Code를 켜지 못했어요. `claude` 명령이 깔려 있는지 봐요.');
    }
    const closed = once(child, 'close');
    let complaint = '';
    child.stderr.on('data', (chunk: Buffer) => (complaint += chunk.toString()));
    // Claude가 읽기 전에 끝나면 나는 오류예요. 까닭은 아래에서 stderr로 알려요.
    child.stdin.on('error', () => {});
    child.stdin.end(prompt(turn));

    let text = '';
    let answer: { text: string; session: string } | undefined;
    for await (const line of createInterface({ input: child.stdout })) {
      const said = JSON.parse(line) as ClaudeEvent;
      if (said.type === 'stream_event') {
        // 코드를 읽기 전에 한 말은 답이 아니라서 새 말을 시작하면 비워요.
        if (said.event.type === 'message_start') text = '';
        if (said.event.delta?.type !== 'text_delta') continue;
        text += said.event.delta.text;
        onText(text);
      } else if (said.type === 'result') {
        if (said.is_error) complaint = said.result ?? complaint;
        else answer = { text: said.result!, session: said.session_id };
      }
    }
    await closed;
    if (!answer) throw new Error(`Claude가 답을 마치지 못했어요.\n${complaint}`.trim());
    return answer;
  }
}

/** 앱의 설정과 훅은 읽지 않고, 앱 폴더 안을 읽는 도구만 줘요. */
function args(session: string | undefined): string[] {
  return [
    '--print',
    '--verbose',
    '--output-format',
    'stream-json',
    '--include-partial-messages',
    '--restricted',
    '--strict-mcp-config',
    '--tools',
    'Read,Glob,Grep',
    '--permission-mode',
    'dontAsk',
    '--append-system-prompt',
    ROLE,
    ...(session ? ['--resume', session] : []),
  ];
}

/** 앞의 대화를 기억하면 새로 한 말만, 아니면 요청과 대화를 처음부터 들려줘요. */
function prompt({ request, messages, session }: ChatTurn): string {
  if (session) {
    return messages
      .slice(messages.findLastIndex(({ author }) => author === 'agent') + 1)
      .map(({ text }) => text)
      .join('\n\n');
  }
  const { label, idea, figma } = request;
  const told = JSON.stringify({ request: { label, idea, figma }, messages }, null, 2);
  return `요청과 지금까지 나눈 대화예요. \`person\`이 요청한 사람이고 \`agent\`가 당신이에요. 이어서 말해요.\n\n${told}`;
}

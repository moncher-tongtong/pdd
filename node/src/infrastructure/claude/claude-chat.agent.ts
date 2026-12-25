import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { CHAT_ROLE, chatPrompt } from '../agent/chat.prompt.js';
import { runClaude } from './claude.process.js';
import type { StreamEvent } from './claude.process.js';

export class ClaudeChatAgent extends ChatAgent {
  constructor(
    private readonly app: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async reply(
    turn: ChatTurn,
    onText: (text: string) => void,
    signal: AbortSignal,
  ): Promise<{ text: string; session: string }> {
    let text = '';
    const onStream = (event: StreamEvent): void => {
      // 코드를 읽기 전에 한 말은 답이 아니라서 새 말을 시작하면 비워요.
      if (event.type === 'message_start') text = '';
      if (event.delta?.type !== 'text_delta') return;
      text += event.delta.text;
      onText(text);
    };
    const { result, session_id } = await runClaude(
      this.app,
      this.options,
      argsFor(turn),
      chatPrompt(turn),
      onStream,
      signal,
    );
    return { text: result!, session: session_id };
  }
}

/** 앱 폴더 안을 읽는 도구만 줘요. */
function argsFor({ session }: ChatTurn): string[] {
  return [
    '--tools',
    'Read,Glob,Grep',
    '--append-system-prompt',
    CHAT_ROLE,
    ...(session ? ['--resume', session] : []),
  ];
}

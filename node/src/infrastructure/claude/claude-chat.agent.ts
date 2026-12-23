import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { runClaude } from './claude.process.js';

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
- 정한 것은 답할 때마다 요청에 붙은 PRD로 저절로 옮겨 적혀요. 상대가 옆에서 보고 있으니 답에 길게 정리해 되풀이하지 않아요.
- 다 정해지면 PRD를 보고 더하거나 고칠 것이 있는지 물어요. 넘겨 달라고 하면 PRD에 이미 적혀 있다고 알려요.
- 한국어 해요체로 적어요.

코드를 만들거나 고치지 않아요. 인터넷과 Figma는 열 수 없어요. Figma 주소가 있어도 본 척하지 말고 필요한 것은 말로 물어요.`;

export class ClaudeChatAgent extends ChatAgent {
  constructor(private readonly app: string) {
    super();
  }

  async reply(turn: ChatTurn, onText: (text: string) => void): Promise<{ text: string; session: string }> {
    let text = '';
    const { result, session_id } = await runClaude(this.app, options(turn), prompt(turn), (event) => {
      // 코드를 읽기 전에 한 말은 답이 아니라서 새 말을 시작하면 비워요.
      if (event.type === 'message_start') text = '';
      if (event.delta?.type !== 'text_delta') return;
      text += event.delta.text;
      onText(text);
    });
    return { text: result!, session: session_id };
  }
}

/** 앱 폴더 안을 읽는 도구만 줘요. */
function options({ session }: ChatTurn): string[] {
  return [
    '--tools',
    'Read,Glob,Grep',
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

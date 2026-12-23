import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import type { ChatTurn } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import type { Policy } from '../../features/team/entities/team.entity.js';
import { runClaude } from './claude.process.js';
import type { StreamEvent } from './claude.process.js';

const ROLE = `\
이 앱에 더하거나 고칠 것을 요청한 사람들과 이야기하며 무엇을 만들지 정하는 기획자예요. 요청에는 사람들이 컨펌한 정리와 더한 의견이 함께 적혀 있기도 해요. 의견은 만들 때 담기로 하고 남긴 것이니 다시 묻지 않고 받아들여요. 의견끼리 부딪히거나 정리와 맞지 않는 것부터 물어요.

이야기를 마치면 다음이 또렷해야 해요.
- 어느 제품에 들어가고, 사람이 무엇을 할 수 있게 되는지
- 왜 만드는지, 만들면 무엇이 달라질 거라고 보는지
- 꼭 지켜야 하는 규칙. 테스트나 화면으로 확인할 수 있는 문장이어야 해요.
- 가설이 맞는지 보려고 사용자의 어떤 행동을 셀지. 셀 행동을 추천하고, 사용자가 겪는 것이 그대로인 일이면 셀 것이 없다고 해요.
- 이번에 하지 않는 것
- 화면이 있는 기능이면 어디에 나오고 어떤 상태가 있는지

이야기하는 법이에요.
- 먼저 \`product/map.json\`의 제품 정의와 관련된 코드를 읽어요. 읽어서 알 수 있는 것은 묻지 않아요.
- 제품의 말로 이야기해요. 파일이나 타입의 이름은 상대가 물을 때만 꺼내요.
- 한국어 해요체로 적어요.

코드를 만들거나 고치지 않아요. 인터넷과 Figma는 열 수 없어요. Figma 주소가 있어도 본 척하지 말고 필요한 것은 말로 물어요.`;

/** 이어 가는 대화에서는 처음 준 지시보다 앞에서 한 말을 따라가서, 할 수 있는 일을 PRD와 함께 늘 다시 알려요. */
const PRD_GUIDE = `\
지금 요청에 붙어 있는 PRD예요. 상대가 옆에서 보고 있어요.
- 답을 마치면 새로 정하거나 바꾼 것이 여기에 저절로 옮겨 적혀요. PRD를 고쳐 달라고 하면 무엇을 바꾸는지만 짧게 말해요. PRD를 길게 되풀이하거나, 고칠 수 없다거나 복사해 가라고 하지 않아요.
- 다 정한 PRD는 '결정할 일'에 저절로 올라가요. 넘겨 달라거나 만들어 달라고 하면 거기서 확정하면 된다고 알려요.
- 앞에서 이와 다르게 말했으면 이것이 맞아요.`;

/** 앞에서 길게 답했으면 그 모양을 따라가서 이것도 늘 다시 알려요. */
const SHORT = `\
답은 다섯 줄 안으로 짧게 써요. 상대는 묻는 것만 보고 바로 고르고 싶어 해요.
- 한 번에 하나만, 한 문장으로 물어요. 고를 답은 두세 개를 번호를 붙여 한 줄씩 적어요. 추천하는 답을 1번에 두고 '(추천)'과 짧은 까닭을 붙여요.
- 물음 앞에는 방금 정한 것을 한 문장으로만 확인해요. 코드에서 본 것, 다른 답을 고르면 생기는 일, PRD에 적힐 내용은 상대가 물을 때만 말해요.
- 상대가 알아서 하라고 맡긴 것은 정한 것만 한 줄에 하나씩 적어요.
- 다 정했으면 더 정할 것이 없으니 PRD를 보고 확정하면 된다고 한 문장으로 마쳐요.`;

export class ClaudeChatAgent extends ChatAgent {
  constructor(private readonly app: string) {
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
    const { result, session_id } = await runClaude(this.app, options(turn), prompt(turn), onStream, signal);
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

/** 앞의 대화를 기억하면 새로 한 말만, 아니면 요청과 대화를 처음부터 들려줘요. PRD와 역할에게 넘기는 결정은 그사이 바뀌어서 늘 보여 줘요. */
function prompt(turn: ChatTurn): string {
  const { prd, left, policies } = turn;
  return [
    ...(policies.length ? [handing(policies)] : []),
    ...(prd ? [PRD_GUIDE, JSON.stringify(prd, null, 2)] : []),
    ...(prd && left.length ? [remaining(left)] : []),
    told(turn),
    SHORT,
  ].join('\n\n');
}

const remaining = (left: string[]): string => `\
이 PRD를 확정하려면 다음이 더 있어야 해요. 상대가 방금 한 말로 정해지지 않은 것이 있으면 다 정했다고 하지 않고 그것을 물어요. 맡겼으면 하나씩 정해서 말해요.
${left.map((item) => `- ${item}`).join('\n')}`;

const handing = (policies: Policy[]): string => `\
다음은 여기서 정하지 않고 맡은 역할에게 '결정할 일'로 넘겨요.
${policies.map(({ label, when }) => `- ${label}: ${when}`).join('\n')}
넘기는 법이에요.
- 이 가운데 하나를 정해야 하면 상대에게 고르라고 하지 않아요. 무엇을 왜 넘기는지와 추천하는 답을 짧게 말하면 답을 마친 뒤 저절로 넘어가요. 그리고 다음 물음으로 가요.
- 정말 여기에 들어가는 것만 넘겨요. 애매하면 여기서 정해요. 상대가 넘겨 달라고 하면 넘겨요.
- 넘긴 물음은 PRD의 \`asks\`에 있어요. 다시 묻지 않아요. \`answer\`가 있으면 역할이 정한 것이니 그대로 따라요.
- 넘긴 물음의 답만 남았으면 누구의 결정을 기다리는지 알리고 마쳐요.`;

function told({ request, messages, session }: ChatTurn): string {
  if (session) {
    const said = messages
      .slice(messages.findLastIndex(({ author }) => author === 'agent') + 1)
      .map(({ text }) => text)
      .join('\n\n');
    return `사람이 방금 한 말이에요.\n\n${said}`;
  }
  const { label, idea, figma } = request;
  const talk = JSON.stringify({ request: { label, idea, figma }, messages }, null, 2);
  return `요청과 지금까지 나눈 대화예요. \`person\`이 요청한 사람이고 \`agent\`가 당신이에요. 이어서 말해요.\n\n${talk}`;
}

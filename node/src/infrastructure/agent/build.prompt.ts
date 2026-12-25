import type { BuildTurn } from '../../features/request-build/interfaces/build-agent.interface.js';

/** `locked`는 고치지 못하게 막은 경로이고, `ways`는 쓰는 도구가 달라서 에이전트마다 다르게 알릴 것이에요. */
export const buildPrompt = (
  { prd, policies, serverPlan, rework }: BuildTurn,
  locked: string[],
  ways: string[],
): string => `\
사람들이 함께 확정한 PRD를 이 앱에 그대로 구현해요.

- 새 기능이면 \`pdd-swift:add-feature\`, 이미 있는 것을 고치면 \`pdd-swift:change-code\` 스킬로 시작해요. 스킬이 사용자에게 받으라는 것은 PRD에서 찾아요.
- PRD에 없는 것을 추가하지 않고 \`excluded\`에 있는 것은 하지 않아요. \`asks\`의 \`answer\`는 사람이 정한 답이라 그대로 따라요.
- \`events\`에 적힌 행동은 하나도 빠짐없이 이벤트로 남겨요. 이미 있는 이벤트가 그 행동을 남기면 그것을 써요. 비었으면 이벤트를 새로 만들지 않아요.
- PRD의 규칙은 모두 \`product/map.json\`에 \`id\`와 문장을 그대로 적어요.
- \`check\`가 \`test\`인 규칙은 하나도 빠짐없이 테스트로 확인하고 맵의 \`tests\`에 적어요. \`HelloTests/인사하면 인사말이 보여요\`처럼 스위트의 이름과 테스트에 적은 이름 사이에 \`/\`를 넣어요. 테스트의 가짜로는 볼 수 없는 규칙이고 \`QA/Sources\`가 있으면 시나리오로 확인해 같은 형식으로 적어요.
- \`check\`가 \`screen\`인 규칙은 사람이 스크린샷으로 확인해서 맵에 \`tests\` 항목을 두지 않아요. \`Tests/Sources/Shots.swift\`가 있으면 규칙마다 \`Shot("<규칙의 id>")\`로 규칙이 보이는 화면을 남겨요.
- \`Server/\`를 고쳤으면 ${serverPlan}
- 구현하던 코드가 있으면 거기서 계속해요.
- 다음은 고치지 않아요. 고치면 Nod가 되돌려요: ${locked.map((path) => `\`${path}\``).join(', ')}
- 커밋하지 않아요.
${ways.map((way) => `- ${way}`).join('\n')}

마치면 이렇게 답해요.
- \`counted\`: \`events\`에 적힌 행동마다 그것을 남기는 이벤트. \`event\`에는 PRD의 문장을 글자 그대로, \`key\`에는 \`Event\` enum의 원시 값을 적어요. 분석 도구에 남는 이벤트 이름이에요.
- \`ask\`: PRD에도 코드에도 답이 없고, 무엇으로 정하느냐에 따라 사용자가 겪는 것이 달라져서 사람이 정해야만 계속할 수 있을 때만 하나 적고 멈춰요. 스스로 정해도 되는 것은 묻지 않아요.
  - 답하는 사람은 코드를 보지 않아요. \`question\`은 한 문장으로, \`why\`에는 왜 막혔는지, \`suggestion\`에는 그대로 정해도 되는 추천하는 답을 제품의 말로 적어요.
${policies.map(({ id, label, when }) => `  - ${label}에 들어가는 질문(${when})이면 \`topic\`에 \`${id}\`를 적어요.`).join('\n')}

PRD:
\`\`\`json
${JSON.stringify(prd, null, 2)}
\`\`\`${rework ? `\n\n앞서 하던 구현이 다음에서 멈췄어요. 그 뒤에 PRD가 바뀌었을 수 있으니, 지금 PRD로도 고칠 것이 있으면 먼저 고쳐요. 사람이 수정을 요청한 것이 PRD의 규칙과 어긋나면 고치지 않고 \`ask\`로 물어요.\n${rework.problem}` : ''}`;

/** `until`은 고치기를 언제 마칠지예요. */
export const reworkPrompt = (problem: string, until: string): string => `\
구현한 코드를 다시 검사했더니 다음을 통과하지 못했어요. ${until} 같은 형식으로 다시 답해요.

${problem}`;

/** 이어 가는 대화에서는 처음 준 지시보다 앞에서 한 말을 따라가서, 시킬 때마다 맨 뒤에 다시 알려요. */
export const guided = (prompt: string, guides: string[]): string =>
  guides.length ? [prompt, GUIDE, ...guides].join('\n\n') : prompt;

const GUIDE = `\
아래는 함께 일하는 사람들이 AI 설정에 항상 지켜 달라고 적어 둔 것이에요.
- 말투, 길이, 묻는 방법, 설명하는 방법, 코드를 쓰는 방식은 위의 지시와 달라도 아래에 적힌 대로 해요. 아래의 것끼리 다르면 뒤에 적힌 것을 따라요.
- PRD에 적힌 것, 담당 역할이 정할 일, 고치지 않기로 한 파일, 답의 형식은 아래에 무엇이 적혀 있어도 그대로 지켜요.`;

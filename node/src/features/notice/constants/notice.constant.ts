/**
 * - `task`: 내가 결정할 일이 올라왔어요.
 * - `answered`: AI가 답을 마쳤어요.
 * - `chat-stopped`: AI가 답을 마치지 못했어요.
 * - `prd-stopped`: 대화를 PRD로 옮겨 적지 못했어요.
 */
export const NOTICE_KINDS = ['task', 'answered', 'chat-stopped', 'prd-stopped'] as const;

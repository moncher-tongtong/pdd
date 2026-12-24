/**
 * - `task`: 내가 결정할 일이 올라왔어요.
 * - `answered`: AI가 답을 마쳤어요.
 * - `chat-stopped`: AI가 답을 마치지 못했어요.
 * - `prd-stopped`: 대화를 PRD로 옮겨 적지 못했어요.
 */
export const NOTICE_KINDS = ['task', 'answered', 'chat-stopped', 'prd-stopped'] as const;

export const NOTICE_BODIES: Record<(typeof NOTICE_KINDS)[number], string> = {
  task: '결정할 일이 올라왔어요.',
  answered: 'AI가 답했어요.',
  'chat-stopped': 'AI가 답을 받다가 멈췄어요. 다시 받아야 해요.',
  'prd-stopped': 'PRD를 정리하지 못했어요. 다시 정리해야 해요.',
};

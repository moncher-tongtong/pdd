/**
 * - `task`: 내가 결정할 일이 올라왔어요.
 * - `answered`: AI가 답을 마쳤어요.
 * - `chat-stopped`: AI가 답을 마치지 못했어요.
 * - `prd-stopped`: 대화를 PRD로 옮겨 적지 못했어요.
 * - `released`: 내가 참여한 기능이 App Store에 나갔어요.
 * - `release-stopped`: 내가 참여한 기능의 배포가 반려되거나 멈췄어요.
 */
export const NOTICE_KINDS = [
  'task',
  'answered',
  'chat-stopped',
  'prd-stopped',
  'released',
  'release-stopped',
] as const;

export const NOTICE_BODIES: Record<(typeof NOTICE_KINDS)[number], string> = {
  task: '결정할 일이 올라왔어요.',
  answered: 'AI가 답했어요.',
  'chat-stopped': 'AI가 답을 받다가 멈췄어요. 다시 받아야 해요.',
  'prd-stopped': 'PRD를 정리하지 못했어요. 다시 정리해야 해요.',
  released: 'App Store에 나갔어요.',
  'release-stopped': '배포가 멈췄어요. 까닭을 보고 다시 제출해야 해요.',
};

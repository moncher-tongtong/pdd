/**
 * - `task`: 내가 결정할 일이 올라왔어요.
 * - `answered`: AI가 답을 마쳤어요.
 * - `chat-stopped`: AI가 답을 마치지 못했어요.
 * - `prd-stopped`: 대화를 PRD로 옮겨 적지 못했어요.
 * - `released`: 내가 참여한 기능이 App Store나 서버에 나갔어요.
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
  task: '결정할 일이 생겼어요.',
  answered: 'AI가 답했어요.',
  'chat-stopped': 'AI의 답변이 중간에 끊겼어요. 답변을 다시 받아 주세요.',
  'prd-stopped': '대화를 PRD에 반영하지 못했어요. PRD를 열어 다시 시도해 주세요.',
  released: '배포했어요.',
  'release-stopped': '배포하지 못했어요. 이유를 확인하고 다시 배포해 주세요.',
};

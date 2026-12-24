/**
 * - `summary`: AI가 아이디어를 정리해요.
 * - `reply`: AI가 대화에 답해요.
 * - `prd`: AI가 대화를 PRD에 옮겨 적어요.
 *
 * 나머지는 PRD를 만드는 일이고 `BUILD_STATES`의 이름을 그대로 써요.
 */
export const WORK_KINDS = [
  'summary',
  'reply',
  'prd',
  'queued',
  'building',
  'checking',
  'merging',
  'canceling',
] as const;

export const WORK_LABELS: Record<(typeof WORK_KINDS)[number], string> = {
  summary: '아이디어 정리 중',
  reply: 'AI가 답하는 중',
  prd: 'PRD 정리 중',
  queued: '구현 대기',
  building: '구현 중',
  checking: '검사 중',
  merging: '합치는 중',
  canceling: '취소하는 중',
};

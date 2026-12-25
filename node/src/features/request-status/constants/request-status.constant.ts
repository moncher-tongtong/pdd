import { BUILD_STATES } from '../../request-build/constants/request-build.constant.js';
import { PRD_STAGES } from '../../task/constants/task.constant.js';

/** 요청이 지금 어디까지 왔는지예요. PRD를 확정하기 전에는 PRD의 단계를, 확정한 뒤에는 구현의 상태를 따라가요. */
export const PHASES = [
  ...PRD_STAGES.filter((stage) => stage !== 'settled'),
  ...BUILD_STATES.filter((state) => state !== 'none'),
] as const;

export const PHASE_LABELS: Record<(typeof PHASES)[number], string> = {
  drafting: 'PRD 작성 중',
  deciding: '확정 대기',
  ready: '구현 전',
  queued: '구현 대기',
  building: '구현 중',
  checking: '검사 중',
  asking: '결정 필요',
  canceling: '취소하는 중',
  stopped: '구현 멈춤',
  built: '합치기 전',
  merging: '합치는 중',
  merged: '합침',
};

/**
 * 목록에서 함께 보여 줄 묶음이에요. 먼저 보여 줄 것부터예요.
 *
 * - `review`: 다 만들어서 사람이 보고 합칠 차례예요.
 * - `making`: 만들고 있거나 만들 차례예요.
 * - `deciding`: 참여자의 확정을 기다려요.
 * - `drafting`: PRD를 쓰고 있어요.
 * - `merged`: `main`에 합쳤어요.
 */
export const GROUPS = ['review', 'making', 'deciding', 'drafting', 'merged'] as const;

export const GROUP_LABELS: Record<(typeof GROUPS)[number], string> = {
  review: '확인하고 합칠 것',
  making: '구현',
  deciding: '확정 대기',
  drafting: 'PRD 작성 중',
  merged: '합침',
};

/**
 * - `busy`: 에이전트나 서버가 일하고 있어요.
 * - `stuck`: 멈춰서 사람이 다시 시켜야 해요.
 * - `waiting`: 사람이 정하기를 기다려요.
 */
export const TONES = ['busy', 'stuck', 'waiting'] as const;

export const ACTIONS = [
  'edit',
  'deploy',
  'join',
  'leave',
  'rewrite',
  'build',
  'cancel',
  'merge',
  'release',
  'withdraw',
  'remove',
] as const;

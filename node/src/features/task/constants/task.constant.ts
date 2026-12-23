/**
 * - `waiting`: 결정할 사람을 기다려요.
 * - `approved`: 필요한 사람이 모두 받아들였어요.
 * - `returned`: 고칠 것을 적어 에이전트에게 돌려보냈어요.
 * - `withdrawn`: 결정하기 전에 내용이 바뀌어서 거뒀어요.
 */
export const TASK_STATES = ['waiting', 'approved', 'returned', 'withdrawn'] as const;

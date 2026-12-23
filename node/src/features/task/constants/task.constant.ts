/** `prd`는 아이디어의 참여자가 PRD를 확정하는 일이고, `ask`는 맡은 역할이 물음 하나에 답하는 일이에요. */
export const TASK_KINDS = ['prd', 'ask'] as const;

/**
 * - `waiting`: 결정할 사람을 기다려요.
 * - `approved`: 필요한 사람이 모두 받아들였어요.
 * - `returned`: 고칠 것을 적어 에이전트에게 돌려보냈어요.
 * - `withdrawn`: 결정하기 전에 내용이 바뀌어서 거뒀어요.
 */
export const TASK_STATES = ['waiting', 'approved', 'returned', 'withdrawn'] as const;

/**
 * - `drafting`: PRD를 쓰고 있어요.
 * - `deciding`: PRD를 다 써서 참여자의 확정을 기다려요.
 * - `settled`: 참여자가 모두 PRD를 확정했어요.
 */
export const PRD_STAGES = ['drafting', 'deciding', 'settled'] as const;

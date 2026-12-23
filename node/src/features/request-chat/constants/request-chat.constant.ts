export const AUTHORS = ['person', 'agent'] as const;

/**
 * 지금 할 수 있는 일이에요.
 *
 * - `new`: 아직 이야기를 시작하지 않았어요.
 * - `replying`: 에이전트가 답을 쓰고 있어요.
 * - `ready`: 사람이 답할 차례예요.
 * - `stopped`: 에이전트가 답을 마치지 못해서 다시 받아야 해요.
 */
export const CHAT_STATES = ['new', 'replying', 'ready', 'stopped'] as const;

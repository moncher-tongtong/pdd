import type { Specs } from '../../../utils/shape.util.js';

/** 앱의 일을 맡길 수 있는 에이전트예요. 고르기 전에는 맨 앞이 맡아요. */
export const AGENTS = ['claude', 'codex'] as const;

/** 쓸 수 있는지 물은 답을 기억하는 시간이에요. */
export const STATUS_MS = 10_000;

export const AGENT_SPECS: Specs = {
  choice: { agent: { type: 'choice', choices: AGENTS, required: true } },
};

import type { Specs } from '../../../utils/shape.util.js';

/** AI가 하는 일이에요. 아이디어를 요약하고, 대화하고, PRD를 쓰고, 구현해요. */
export const JOBS = ['idea', 'chat', 'prd', 'build'] as const;

/** 앱의 일을 맡길 수 있는 에이전트예요. 고르기 전에는 맨 앞이 맡아요. */
export const AGENTS = ['claude', 'codex'] as const;

export const AGENT_NAMES: Record<(typeof AGENTS)[number], string> = {
  claude: 'Claude Code',
  codex: 'Codex',
};

/** 얼마나 깊이 생각할지예요. 뒤로 갈수록 오래 생각하고 사용량을 많이 써요. */
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;

/** 모델의 이름은 명령의 인자가 돼요. */
export const MODEL = /^[A-Za-z0-9][\w.:/[\]-]*$/;

/** 고를 수 있는 것을 물은 답을 기억하는 시간이에요. */
export const OFFER_MS = 10_000;

export const AGENT_SPECS: Specs = {
  setting: {
    job: { type: 'choice', choices: JOBS, required: true },
    choice: { type: 'object', of: 'choice' },
    guide: { type: 'text' },
  },
  choice: {
    agent: { type: 'choice', choices: AGENTS, required: true },
    model: { type: 'text' },
    effort: { type: 'choice', choices: EFFORTS },
  },
};

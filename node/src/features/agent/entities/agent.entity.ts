import type { AGENTS, EFFORTS, JOBS } from '../constants/agent.constant.js';

export type AgentJob = (typeof JOBS)[number];

export type AgentId = (typeof AGENTS)[number];

export type Effort = (typeof EFFORTS)[number];

/** 모델과 깊이는 정하지 않으면 기본값을 써요. */
export interface AgentChoice {
  agent: AgentId;
  model?: string;
  effort?: Effort;
}

/** 일 하나를 어떻게 맡길지예요. 프로젝트에서 정하고, 사람마다 자기가 시킨 일에만 쓸 것을 또 정해요. */
export interface AgentSetting {
  /** 사람의 것에 없으면 프로젝트의 것을 따르고, 프로젝트의 것에도 없으면 맨 앞의 에이전트가 맡아요. */
  choice?: AgentChoice;
  /** 시킬 때마다 함께 알려 주는 글이에요. 사람의 글은 프로젝트의 글에 더해요. */
  guide?: string;
}

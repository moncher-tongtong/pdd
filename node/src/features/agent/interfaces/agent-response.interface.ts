import type { AgentId } from '../entities/agent.entity.js';

export interface AgentStatus {
  id: AgentId;
  name: string;
  /** 지금 고를 수 없는 까닭이에요. */
  blocked?: string;
}

export interface AgentResponse {
  chosen: AgentId;
  agents: AgentStatus[];
  /** 내가 고를 수 없는 까닭이에요. */
  locked?: string;
}

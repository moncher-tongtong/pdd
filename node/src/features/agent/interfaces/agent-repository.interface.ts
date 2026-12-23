import type { AgentId } from '../entities/agent.entity.js';

export abstract class AgentRepository {
  /** 누가 골랐는지와 함께 쌓아요. 앞의 것은 지우지 않아요. */
  abstract add(agent: AgentId, author: string): void;
  abstract latest(): AgentId | undefined;
}

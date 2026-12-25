import type { AgentJob, AgentSetting } from '../entities/agent.entity.js';

export abstract class AgentRepository {
  /** 누가 정했는지와 함께 쌓아요. 앞의 것은 지우지 않아요. */
  abstract add(job: AgentJob, setting: AgentSetting, author: string): void;
  abstract latest(job: AgentJob): AgentSetting;
  /** 앞의 것을 덮어써요. */
  abstract keepOwn(person: string, job: AgentJob, setting: AgentSetting): void;
  abstract own(person: string, job: AgentJob): AgentSetting;
}

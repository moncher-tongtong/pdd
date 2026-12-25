import type { AgentId, AgentJob, AgentSetting, Effort } from '../entities/agent.entity.js';

export interface AgentStatus {
  id: AgentId;
  name: string;
  /** 지금 고를 수 없는 까닭이에요. */
  blocked?: string;
}

/** 고른 에이전트와 모델에서 고를 수 있는 것이에요. 이미 고른 것은 지금 고를 수 없어도 들어 있어요. */
export interface AgentOptionsResponse {
  models: { id: string; name: string }[];
  efforts: Effort[];
}

export interface AgentSettingResponse extends AgentSetting {
  /** `choice`가 없으면 없어요. */
  options?: AgentOptionsResponse;
}

export interface AgentJobResponse {
  id: AgentJob;
  project: AgentSettingResponse;
  mine: AgentSettingResponse;
  /** 지금 정한 모델로는 내가 시킨 이 일을 할 수 없는 까닭이에요. */
  problem?: string;
}

export interface AgentResponse {
  jobs: AgentJobResponse[];
  /** 내가 시킨 일을 할 Mac의 에이전트예요. */
  agents: AgentStatus[];
  /** 내가 프로젝트의 것을 바꿀 수 없는 까닭이에요. */
  locked?: string;
}

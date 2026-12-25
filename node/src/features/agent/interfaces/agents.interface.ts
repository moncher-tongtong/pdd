import type { IdeaWriter } from '../../idea/interfaces/idea-writer.interface.js';
import type { BuildAgent } from '../../request-build/interfaces/build-agent.interface.js';
import type { ChatAgent } from '../../request-chat/interfaces/chat-agent.interface.js';
import type { PrdWriter } from '../../request-prd/interfaces/prd-writer.interface.js';
import type { AgentChoice, AgentId, AgentJob } from '../entities/agent.entity.js';

/** 에이전트 하나가 맡는 일이에요. */
export interface Agent {
  idea: IdeaWriter;
  chat: ChatAgent;
  prd: PrdWriter;
  build: BuildAgent;
}

/** 일을 시킬 때마다 함께 정하는 것이에요. */
export interface AgentOptions extends Omit<AgentChoice, 'agent'> {
  /** 늘 지킬 것을 적은 글이에요. 서로 다르면 뒤의 것이 앞서요. */
  guides: string[];
}

/** 어느 에이전트에게 어떻게 시킬지예요. */
export interface Assignment {
  agent: AgentId;
  options: AgentOptions;
}

/** 시킨 일을 할 에이전트예요. */
export interface Chosen<Job extends AgentJob> extends Assignment {
  worker: Agent[Job];
}

export interface AgentModel {
  id: string;
  name: string;
  /** 에이전트가 부르는 이름 그대로예요. 서버가 모르는 것도 있어요. */
  efforts: string[];
}

/** 일을 할 Mac의 에이전트에서 지금 고를 수 있는 것이에요. */
export interface AgentOffer {
  /** 이 에이전트를 쓸 수 없는 까닭이에요. */
  blocked?: string;
  /** 모델을 고르지 않았을 때 고를 수 있는 깊이예요. */
  efforts: string[];
  /** 에이전트가 알려 주지 않으면 비어 있어요. 그때는 기본 모델만 써요. */
  models: AgentModel[];
}

/** `person`이 시킨 일을 할 Mac의 에이전트예요. 없으면 프로젝트의 Mac의 것이에요. */
export abstract class Agents {
  abstract of(person: string | undefined, options: AgentOptions): Record<AgentId, Agent>;
  abstract offer(person: string, agent: AgentId): Promise<AgentOffer>;
}

import type { IdeaWriter } from '../../idea/interfaces/idea-writer.interface.js';
import type { BuildAgent } from '../../request-build/interfaces/build-agent.interface.js';
import type { ChatAgent } from '../../request-chat/interfaces/chat-agent.interface.js';
import type { PrdWriter } from '../../request-prd/interfaces/prd-writer.interface.js';
import type { AgentId } from '../entities/agent.entity.js';

/** 에이전트 하나가 맡는 일이에요. */
export interface Agent {
  name: string;
  idea: IdeaWriter;
  chat: ChatAgent;
  prd: PrdWriter;
  build: BuildAgent;
  /** 이 일을 할 Mac에서 지금 쓸 수 없는 까닭이에요. 쓸 수 있으면 없어요. */
  blocked(): Promise<string | undefined>;
}

export abstract class Agents {
  /** `person`이 시킨 일을 할 Mac의 에이전트예요. 없으면 프로젝트의 Mac의 것이에요. */
  abstract of(person: string | undefined): Record<AgentId, Agent>;
}

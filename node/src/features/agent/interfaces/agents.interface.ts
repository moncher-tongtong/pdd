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
  /** 이 프로젝트를 맡은 Mac에서 지금 쓸 수 없는 까닭이에요. 쓸 수 있으면 없어요. */
  blocked(): Promise<string | undefined>;
}

/** 고를 수 있는 에이전트마다 하나씩 있어야 해요. */
export abstract class Agents implements Record<AgentId, Agent> {
  abstract readonly claude: Agent;
  abstract readonly codex: Agent;
}

import type { AgentId } from '../../agent/entities/agent.entity.js';
import type { ChatMessage } from '../entities/request-chat.entity.js';

export abstract class RequestChatRepository {
  abstract add(requestId: string, message: ChatMessage): void;
  /** 먼저 적은 것부터 돌려줘요. */
  abstract messages(requestId: string): ChatMessage[];
  /** 마지막 말이 에이전트의 답이면 그것을 적은 때예요. 1970년부터 센 초예요. */
  abstract answeredAt(requestId: string): number | undefined;
  /** `agent`가 앞의 대화를 기억하는 자리예요. 없거나 다른 에이전트와 이야기했으면 처음부터 들려줘야 해요. */
  abstract session(requestId: string, agent: AgentId): string | undefined;
  /** 마지막에 이야기한 에이전트의 자리만 기억해요. */
  abstract keepSession(requestId: string, agent: AgentId, session: string): void;
  abstract dropSession(requestId: string): void;
  abstract dropSessions(): void;
}

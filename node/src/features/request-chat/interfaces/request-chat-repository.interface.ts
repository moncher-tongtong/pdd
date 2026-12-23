import type { ChatMessage } from '../entities/request-chat.entity.js';

export abstract class RequestChatRepository {
  abstract add(requestId: string, message: ChatMessage): void;
  /** 먼저 적은 것부터 돌려줘요. */
  abstract messages(requestId: string): ChatMessage[];
  /** 에이전트가 앞의 대화를 기억하는 자리예요. 없으면 처음부터 다시 들려줘야 해요. */
  abstract session(requestId: string): string | undefined;
  abstract keepSession(requestId: string, session: string | undefined): void;
}

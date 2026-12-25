import type { Assignment } from '../../agent/interfaces/agents.interface.js';
import type { ChatMessage } from '../entities/request-chat.entity.js';

export abstract class RequestChatRepository {
  abstract add(requestId: string, message: ChatMessage): void;
  /** 먼저 적은 것부터 돌려줘요. */
  abstract messages(requestId: string): ChatMessage[];
  /** 마지막 말이 에이전트의 답이면 그것을 적은 때예요. 1970년부터 센 초예요. */
  abstract answeredAt(requestId: string): number | undefined;
  /**
   * 에이전트가 앞의 대화를 기억하는 자리예요. 자리는 이야기한 Mac에만 있어서, `seat`는 그 Mac이에요. 없거나 다른
   * 에이전트나 다른 Mac에서 이야기했으면 처음부터 들려줘야 해요. 이어 가면 처음의 모델을 계속 쓰고 앞에서 알려 준 글도
   * 계속 따라서, 시키는 방법이 조금이라도 다르면 그래요.
   */
  abstract session(requestId: string, how: Assignment, seat: string): string | undefined;
  /** 마지막에 이야기한 자리만 기억해요. */
  abstract keepSession(requestId: string, how: Assignment, at: { seat: string; session: string }): void;
  abstract dropSession(requestId: string): void;
}

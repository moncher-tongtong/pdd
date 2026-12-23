import type { FeatureRequest } from '../../feature-request/entities/feature-request.entity.js';
import type { ChatMessage } from '../entities/request-chat.entity.js';

export interface ChatTurn {
  request: FeatureRequest;
  messages: ChatMessage[];
  session?: string;
}

/** 요청을 함께 구체화하는 에이전트예요. 앱의 코드를 읽기만 해요. */
export abstract class ChatAgent {
  /** 마지막 말에 답해요. 답을 쓰는 동안 지금까지 쓴 것을 `onText`로 알려요. */
  abstract reply(turn: ChatTurn, onText: (text: string) => void): Promise<{ text: string; session: string }>;
}

import type { ChatState, NamedMessage } from '../entities/request-chat.entity.js';

export interface ChatMessageResponse extends Omit<NamedMessage, 'member'> {
  /** 부른 사람이 한 말인지예요. */
  mine: boolean;
}

export interface RequestChatResponse {
  state: ChatState;
  /** 에이전트가 답을 마치지 못한 까닭이에요. */
  problem?: string;
  /** 먼저 적은 것부터예요. 쓰고 있는 답은 쓴 만큼 마지막에 들어 있어요. */
  messages: ChatMessageResponse[];
  /** 답을 쓰고 있으면 쓰기 시작한 때예요. 1970년부터 센 초예요. */
  replyingSince?: number;
  /** 마친 답을 PRD로 옮겨 적고 있으면 적기 시작한 때예요. 1970년부터 센 초예요. */
  writingPrdSince?: number;
}

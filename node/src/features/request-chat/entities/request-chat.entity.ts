import type { AUTHORS, CHAT_STATES } from '../constants/request-chat.constant.js';

export interface ChatMessage {
  author: (typeof AUTHORS)[number];
  /** 말한 사람의 id예요. */
  member?: string;
  text: string;
}

/** 에이전트에게 들려줄 말이에요. */
export interface NamedMessage extends ChatMessage {
  /** 말한 사람의 지금 이름이에요. */
  name?: string;
}

export type ChatState = (typeof CHAT_STATES)[number];

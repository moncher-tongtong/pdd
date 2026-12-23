import type { AUTHORS, CHAT_STATES } from '../constants/request-chat.constant.js';

export interface ChatMessage {
  author: (typeof AUTHORS)[number];
  /** 말한 사람이에요. 나중에 바뀌어도 알 수 있게 말할 때의 이름을 적어요. */
  name?: string;
  /** 말한 사람의 id예요. */
  member?: string;
  text: string;
}

export type ChatState = (typeof CHAT_STATES)[number];

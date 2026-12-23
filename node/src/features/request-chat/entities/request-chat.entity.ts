import type { AUTHORS, CHAT_STATES } from '../constants/request-chat.constant.js';

export interface ChatMessage {
  author: (typeof AUTHORS)[number];
  text: string;
}

export type ChatState = (typeof CHAT_STATES)[number];

import { Module } from '@nestjs/common';
import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';

/** 서버를 띄운 폴더를 앱 저장소로 보고 그 안에서 Claude Code를 돌려요. */
@Module({
  providers: [{ provide: ChatAgent, useFactory: () => new ClaudeChatAgent(process.cwd()) }],
  exports: [ChatAgent],
})
export class ClaudeModule {}

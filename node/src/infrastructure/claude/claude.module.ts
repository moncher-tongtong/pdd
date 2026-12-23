import { Module } from '@nestjs/common';
import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { PrdWriter } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';
import { ClaudePrdWriter } from './claude-prd.writer.js';

/** 서버를 띄운 폴더를 앱 저장소로 보고 그 안에서 Claude Code를 돌려요. */
@Module({
  providers: [
    { provide: ChatAgent, useFactory: () => new ClaudeChatAgent(process.cwd()) },
    { provide: PrdWriter, useFactory: () => new ClaudePrdWriter(process.cwd()) },
  ],
  exports: [ChatAgent, PrdWriter],
})
export class ClaudeModule {}

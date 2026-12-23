import { Module } from '@nestjs/common';
import { IdeaWriter } from '../../features/idea/interfaces/idea-writer.interface.js';
import { ChatAgent } from '../../features/request-chat/interfaces/chat-agent.interface.js';
import { BuildAgent } from '../../features/request-build/interfaces/build-agent.interface.js';
import { PrdWriter } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { ClaudeBuildAgent } from './claude-build.agent.js';
import { ClaudeChatAgent } from './claude-chat.agent.js';
import { ClaudeIdeaWriter } from './claude-idea.writer.js';
import { ClaudePrdWriter } from './claude-prd.writer.js';

/** 서버를 띄운 폴더를 앱 저장소로 보고 그 안에서 Claude Code를 돌려요. */
@Module({
  providers: [
    { provide: IdeaWriter, useFactory: () => new ClaudeIdeaWriter(process.cwd()) },
    { provide: ChatAgent, useFactory: () => new ClaudeChatAgent(process.cwd()) },
    { provide: PrdWriter, useFactory: () => new ClaudePrdWriter(process.cwd()) },
    { provide: BuildAgent, useClass: ClaudeBuildAgent },
  ],
  exports: [IdeaWriter, ChatAgent, PrdWriter, BuildAgent],
})
export class ClaudeModule {}

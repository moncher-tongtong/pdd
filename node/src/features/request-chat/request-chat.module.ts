import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { AgentModule } from '../agent/agent.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestChatController } from './request-chat.controller.js';
import { RequestChatService } from './request-chat.service.js';

/** 받은 요청을 에이전트와 이야기하며 구체화해요. */
@Module({
  imports: [AgentModule, FeatureRequestModule, RequestPrdModule, TeamModule, SqliteModule],
  controllers: [RequestChatController],
  providers: [RequestChatService],
  exports: [RequestChatService],
})
export class RequestChatModule {}

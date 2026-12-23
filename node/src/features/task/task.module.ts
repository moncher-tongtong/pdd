import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { TeamModule } from '../team/team.module.js';
import { TaskController } from './task.controller.js';
import { TaskService } from './task.service.js';

/** 사람이 결정해야 하는 것을 모으고, 결정을 에이전트에게 돌려줘요. */
@Module({
  imports: [FeatureRequestModule, RequestChatModule, RequestPrdModule, TeamModule, SqliteModule],
  controllers: [TaskController],
  providers: [TaskService],
  exports: [TaskService],
})
export class TaskModule {}

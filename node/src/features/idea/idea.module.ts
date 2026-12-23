import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { AgentModule } from '../agent/agent.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { IdeaController } from './idea.controller.js';
import { IdeaService } from './idea.service.js';

/** 의견을 모으고, 컨펌한 것만 PRD로 넘겨요. */
@Module({
  imports: [
    AgentModule,
    FeatureRequestModule,
    ProductDefinitionModule,
    RequestChatModule,
    TaskModule,
    TeamModule,
    SqliteModule,
  ],
  controllers: [IdeaController],
  providers: [IdeaService],
  exports: [IdeaService],
})
export class IdeaModule {}

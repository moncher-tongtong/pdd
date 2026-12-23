import { Module } from '@nestjs/common';
import { ClaudeModule } from '../../infrastructure/claude/claude.module.js';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { IdeaController } from './idea.controller.js';
import { IdeaService } from './idea.service.js';

/** 의견을 모으고, 컨펌한 것만 PRD로 넘겨요. */
@Module({
  imports: [
    FeatureRequestModule,
    ProductDefinitionModule,
    RequestBuildModule,
    RequestChatModule,
    TaskModule,
    TeamModule,
    SqliteModule,
    ClaudeModule,
  ],
  controllers: [IdeaController],
  providers: [IdeaService],
  exports: [IdeaService],
})
export class IdeaModule {}

import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { WorkspaceModule } from '../../infrastructure/workspace/workspace.module.js';
import { AgentModule } from '../agent/agent.module.js';
import { CodeStructureModule } from '../code-structure/code-structure.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestBuildController } from './request-build.controller.js';
import { RequestBuildService } from './request-build.service.js';

/** 확정한 PRD를 앱 저장소의 사본에서 만들어요. */
@Module({
  imports: [
    AgentModule,
    ProductDefinitionModule,
    CodeStructureModule,
    FeatureRequestModule,
    TaskModule,
    TeamModule,
    SqliteModule,
    WorkspaceModule,
  ],
  controllers: [RequestBuildController],
  providers: [RequestBuildService],
  exports: [RequestBuildService],
})
export class RequestBuildModule {}

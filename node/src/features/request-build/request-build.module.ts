import { Module } from '@nestjs/common';
import { ClaudeModule } from '../../infrastructure/claude/claude.module.js';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { WorkspaceModule } from '../../infrastructure/workspace/workspace.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestBuildController } from './request-build.controller.js';
import { RequestBuildService } from './request-build.service.js';

/** 확정한 PRD를 앱 저장소의 사본에서 만들어요. */
@Module({
  imports: [FeatureRequestModule, TaskModule, TeamModule, SqliteModule, ClaudeModule, WorkspaceModule],
  controllers: [RequestBuildController],
  providers: [RequestBuildService],
})
export class RequestBuildModule {}

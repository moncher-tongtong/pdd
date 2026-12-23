import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestDeployController } from './request-deploy.controller.js';
import { RequestDeployService } from './request-deploy.service.js';

/** 만든 것을 어떻게 배포할지 정해요. */
@Module({
  imports: [FeatureRequestModule, TaskModule, TeamModule, SqliteModule],
  controllers: [RequestDeployController],
  providers: [RequestDeployService],
})
export class RequestDeployModule {}

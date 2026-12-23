import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { AgentModule } from '../agent/agent.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestPrdController } from './request-prd.controller.js';
import { RequestPrdService } from './request-prd.service.js';

/** 대화에서 정한 것을 규격에 맞는 PRD로 쌓아요. */
@Module({
  imports: [AgentModule, FeatureRequestModule, ProductDefinitionModule, TeamModule, SqliteModule],
  controllers: [RequestPrdController],
  providers: [RequestPrdService],
  exports: [RequestPrdService],
})
export class RequestPrdModule {}

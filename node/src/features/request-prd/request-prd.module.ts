import { Module } from '@nestjs/common';
import { ClaudeModule } from '../../infrastructure/claude/claude.module.js';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { RequestPrdController } from './request-prd.controller.js';
import { RequestPrdService } from './request-prd.service.js';

/** 대화에서 정한 것을 규격에 맞는 PRD로 쌓아요. */
@Module({
  imports: [FeatureRequestModule, ProductDefinitionModule, SqliteModule, ClaudeModule],
  controllers: [RequestPrdController],
  providers: [RequestPrdService],
  exports: [RequestPrdService],
})
export class RequestPrdModule {}

import { Module } from '@nestjs/common';
import { WorkspaceModule } from '../../infrastructure/workspace/workspace.module.js';
import { ProductMapModule } from '../product-map/product-map.module.js';
import { FeatureRequestController } from './feature-request.controller.js';
import { FeatureRequestService } from './feature-request.service.js';

/** 새 기능을 요청받아 구현, QA, 승인, 배포까지 이어 가요. */
@Module({
  imports: [ProductMapModule, WorkspaceModule],
  controllers: [FeatureRequestController],
  providers: [FeatureRequestService],
  exports: [FeatureRequestService],
})
export class FeatureRequestModule {}

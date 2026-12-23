import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestController } from './feature-request.controller.js';
import { FeatureRequestService } from './feature-request.service.js';

/** 새 기능을 요청받아 쌓아 둬요. */
@Module({
  imports: [SqliteModule],
  controllers: [FeatureRequestController],
  providers: [FeatureRequestService],
  exports: [FeatureRequestService],
})
export class FeatureRequestModule {}

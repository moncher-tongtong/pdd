import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestController } from './feature-request.controller.js';
import { FeatureRequestService } from './feature-request.service.js';

/** 컨펌한 아이디어와 바로 시작한 작업을 PRD를 쓸 요청으로 쌓아 둬요. */
@Module({
  imports: [SqliteModule],
  controllers: [FeatureRequestController],
  providers: [FeatureRequestService],
  exports: [FeatureRequestService],
})
export class FeatureRequestModule {}

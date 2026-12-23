import { Module } from '@nestjs/common';
import { FileModule } from '../../infrastructure/file/file.module.js';
import { FeatureRequestController } from './feature-request.controller.js';
import { FeatureRequestService } from './feature-request.service.js';

/** 새 기능을 요청받아 쌓아 둬요. */
@Module({
  imports: [FileModule],
  controllers: [FeatureRequestController],
  providers: [FeatureRequestService],
})
export class FeatureRequestModule {}

import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestRecordController } from './request-record.controller.js';
import { RequestRecordService } from './request-record.service.js';

/** 요청 하나에서 사람이 결정한 것을 한데 모아 보여 줘요. */
@Module({
  imports: [FeatureRequestModule, TeamModule, SqliteModule],
  controllers: [RequestRecordController],
  providers: [RequestRecordService],
})
export class RequestRecordModule {}

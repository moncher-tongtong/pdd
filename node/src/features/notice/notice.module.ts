import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ReleaseModule } from '../release/release.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { NoticeController } from './notice.controller.js';
import { NoticeService } from './notice.service.js';

/** 에이전트가 멈추고 사람을 기다리면 알려요. */
@Module({
  imports: [
    FeatureRequestModule,
    ReleaseModule,
    RequestChatModule,
    RequestPrdModule,
    TaskModule,
    TeamModule,
    SqliteModule,
  ],
  controllers: [NoticeController],
  providers: [NoticeService],
})
export class NoticeModule {}

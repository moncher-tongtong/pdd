import { Module } from '@nestjs/common';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { ReleaseModule } from '../release/release.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { RequestDeployModule } from '../request-deploy/request-deploy.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { TaskModule } from '../task/task.module.js';
import { TeamModule } from '../team/team.module.js';
import { RequestStatusController } from './request-status.controller.js';
import { RequestStatusService } from './request-status.service.js';

/** 요청이 어디까지 왔는지와 지금 할 수 있는 일을 한데 모아 보여 줘요. */
@Module({
  imports: [
    FeatureRequestModule,
    ReleaseModule,
    RequestBuildModule,
    RequestChatModule,
    RequestDeployModule,
    RequestPrdModule,
    TaskModule,
    TeamModule,
  ],
  controllers: [RequestStatusController],
  providers: [RequestStatusService],
  exports: [RequestStatusService],
})
export class RequestStatusModule {}

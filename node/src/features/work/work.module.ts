import { Module } from '@nestjs/common';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { IdeaModule } from '../idea/idea.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { RequestChatModule } from '../request-chat/request-chat.module.js';
import { TeamModule } from '../team/team.module.js';
import { WorkController } from './work.controller.js';
import { WorkService } from './work.service.js';

/** 에이전트와 서버가 지금 하고 있는 일을 한데 모아 보여 줘요. */
@Module({
  imports: [IdeaModule, FeatureRequestModule, RequestChatModule, RequestBuildModule, TeamModule],
  controllers: [WorkController],
  providers: [WorkService],
})
export class WorkModule {}

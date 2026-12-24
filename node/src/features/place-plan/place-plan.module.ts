import { Module } from '@nestjs/common';
import { IdeaModule } from '../idea/idea.module.js';
import { RequestStatusModule } from '../request-status/request-status.module.js';
import { TeamModule } from '../team/team.module.js';
import { PlacePlanController } from './place-plan.controller.js';
import { PlacePlanService } from './place-plan.service.js';

/** 맵의 어느 자리에 어떤 아이디어와 작업이 붙었는지 모아 보여 줘요. */
@Module({
  imports: [IdeaModule, RequestStatusModule, TeamModule],
  controllers: [PlacePlanController],
  providers: [PlacePlanService],
})
export class PlacePlanModule {}

import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { AccountModule } from './features/account/account.module.js';
import { AgentModule } from './features/agent/agent.module.js';
import { CodeStructureModule } from './features/code-structure/code-structure.module.js';
import { TaskModule } from './features/task/task.module.js';
import { EventMetricModule } from './features/event-metric/event-metric.module.js';
import { FeatureRequestModule } from './features/feature-request/feature-request.module.js';
import { IdeaModule } from './features/idea/idea.module.js';
import { LiveModule } from './features/live/live.module.js';
import { NoticeModule } from './features/notice/notice.module.js';
import { ProductDefinitionModule } from './features/product-definition/product-definition.module.js';
import { ProductMapModule } from './features/product-map/product-map.module.js';
import { RemoteFlagModule } from './features/remote-flag/remote-flag.module.js';
import { RequestBuildModule } from './features/request-build/request-build.module.js';
import { RequestChatModule } from './features/request-chat/request-chat.module.js';
import { RequestDeployModule } from './features/request-deploy/request-deploy.module.js';
import { RequestIntakeModule } from './features/request-intake/request-intake.module.js';
import { RequestPrdModule } from './features/request-prd/request-prd.module.js';
import { RequestStatusModule } from './features/request-status/request-status.module.js';
import { TeamModule } from './features/team/team.module.js';
import { WorkModule } from './features/work/work.module.js';
import { Place } from './place.js';

@Module({
  imports: [
    AccountModule,
    AgentModule,
    LiveModule,
    ProductDefinitionModule,
    CodeStructureModule,
    ProductMapModule,
    RemoteFlagModule,
    EventMetricModule,
    IdeaModule,
    FeatureRequestModule,
    RequestIntakeModule,
    RequestChatModule,
    RequestPrdModule,
    TeamModule,
    TaskModule,
    RequestBuildModule,
    RequestDeployModule,
    NoticeModule,
    RequestStatusModule,
    WorkModule,
  ],
})
class AppModule {}

/** 앱 저장소 하나를 맡은 서버예요. */
export const appAt = (place: Place): DynamicModule => ({
  module: AppModule,
  global: true,
  providers: [{ provide: Place, useValue: place }],
  exports: [Place],
});

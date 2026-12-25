import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { AccountService } from './features/account/account.service.js';
import { AgentModule } from './features/agent/agent.module.js';
import { CodeStructureModule } from './features/code-structure/code-structure.module.js';
import { TaskModule } from './features/task/task.module.js';
import { EventMetricModule } from './features/event-metric/event-metric.module.js';
import { FeatureRequestModule } from './features/feature-request/feature-request.module.js';
import { FeatureSwitchService } from './features/feature-switch/feature-switch.service.js';
import { IdeaModule } from './features/idea/idea.module.js';
import { LiveModule } from './features/live/live.module.js';
import { NoticeModule } from './features/notice/notice.module.js';
import { PlacePlanModule } from './features/place-plan/place-plan.module.js';
import { Mac } from './features/runner/interfaces/mac.interface.js';
import { ProductDefinitionModule } from './features/product-definition/product-definition.module.js';
import { ProductMapModule } from './features/product-map/product-map.module.js';
import { ReleaseModule } from './features/release/release.module.js';
import { RemoteFlagModule } from './features/remote-flag/remote-flag.module.js';
import { RequestBuildModule } from './features/request-build/request-build.module.js';
import { RequestChatModule } from './features/request-chat/request-chat.module.js';
import { RequestDeployModule } from './features/request-deploy/request-deploy.module.js';
import { RequestIntakeModule } from './features/request-intake/request-intake.module.js';
import { RequestPrdModule } from './features/request-prd/request-prd.module.js';
import { RequestRecordModule } from './features/request-record/request-record.module.js';
import { RequestStatusModule } from './features/request-status/request-status.module.js';
import { TeamModule } from './features/team/team.module.js';
import { WorkModule } from './features/work/work.module.js';
import { SharedDatabase } from './infrastructure/sqlite/shared-database.js';
import { Place } from './place.js';

@Module({
  imports: [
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
    ReleaseModule,
    NoticeModule,
    RequestRecordModule,
    RequestStatusModule,
    PlacePlanModule,
    WorkModule,
  ],
})
class AppModule {}

/** 프로젝트 하나를 맡은 앱이에요. 사람과 팀, 이은 Mac, 꺼 둔 기능은 다른 프로젝트와 함께 써요. */
export const appAt = (
  place: Place,
  database: SharedDatabase,
  accountService: AccountService,
  mac: Mac,
  featureSwitchService: FeatureSwitchService,
): DynamicModule => ({
  module: AppModule,
  global: true,
  providers: [
    { provide: Place, useValue: place },
    { provide: SharedDatabase, useValue: database },
    { provide: AccountService, useValue: accountService },
    { provide: Mac, useValue: mac },
    { provide: FeatureSwitchService, useValue: featureSwitchService },
  ],
  exports: [Place, SharedDatabase, AccountService, Mac, FeatureSwitchService],
});

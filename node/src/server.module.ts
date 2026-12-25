import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { AccountModule } from './features/account/account.module.js';
import { ArchiveModule } from './features/archive/archive.module.js';
import { DirectoryModule } from './features/directory/directory.module.js';
import { RunningProjects } from './features/directory/interfaces/running-projects.interface.js';
import { FeatureSwitchModule } from './features/feature-switch/feature-switch.module.js';
import { MapSyncModule } from './features/map-sync/map-sync.module.js';
import { MembershipModule } from './features/membership/membership.module.js';
import { OrganizationModule } from './features/organization/organization.module.js';
import { OverviewModule } from './features/overview/overview.module.js';
import { RunnerModule } from './features/runner/runner.module.js';
import { SharedModule } from './infrastructure/sqlite/shared.module.js';
import { ProjectApps } from './project-apps.js';
import { Settings } from './settings.js';

@Module({
  imports: [
    SharedModule,
    AccountModule,
    DirectoryModule,
    ArchiveModule,
    FeatureSwitchModule,
    MapSyncModule,
    MembershipModule,
    OrganizationModule,
    OverviewModule,
    RunnerModule,
  ],
  providers: [ProjectApps, { provide: RunningProjects, useExisting: ProjectApps }],
  exports: [RunningProjects],
})
class ServerModule {}

/** 모든 프로젝트를 맡은 서버예요. 사람과 프로젝트의 목록만 알고, 프로젝트 안의 일은 프로젝트마다 따로 띄운 앱이 해요. */
export const serverAt = (settings: Settings): DynamicModule => ({
  module: ServerModule,
  global: true,
  providers: [{ provide: Settings, useValue: settings }],
  exports: [Settings],
});

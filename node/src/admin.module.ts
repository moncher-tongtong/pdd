import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { AdminModule } from './features/admin/admin.module.js';
import { ProjectData } from './features/admin/interfaces/project-data.interface.js';
import { SharedDatabase } from './infrastructure/sqlite/shared-database.js';
import { Settings } from './settings.js';

@Module({ imports: [AdminModule] })
class OperatorModule {}

/** 운영자가 쓰는 앱이에요. 고객의 것은 닫고 지우기만 하는 `projectData`로만 만져서, 무엇을 적었는지 물을 길이 없어요. */
export const adminAt = (
  settings: Settings,
  database: SharedDatabase,
  projectData: ProjectData,
): DynamicModule => ({
  module: OperatorModule,
  global: true,
  providers: [
    { provide: Settings, useValue: settings },
    { provide: SharedDatabase, useValue: database },
    // 받은 것을 그대로 두면 이 앱을 닫을 때 Nest가 고객의 프로젝트도 모두 닫아요.
    {
      provide: ProjectData,
      useValue: {
        close: (project) => projectData.close(project),
        erase: (project) => projectData.erase(project),
      } satisfies ProjectData,
    },
  ],
  exports: [Settings, SharedDatabase, ProjectData],
});

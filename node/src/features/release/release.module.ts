import { Module } from '@nestjs/common';
import { MacModule } from '../../infrastructure/runner/mac.module.js';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { FeatureRequestModule } from '../feature-request/feature-request.module.js';
import { RequestBuildModule } from '../request-build/request-build.module.js';
import { TeamModule } from '../team/team.module.js';
import { ReleaseController } from './release.controller.js';
import { ReleaseService } from './release.service.js';

/** 합친 기능을 App Store에 내놓아요. */
@Module({
  imports: [FeatureRequestModule, RequestBuildModule, TeamModule, SqliteModule, MacModule],
  controllers: [ReleaseController],
  providers: [ReleaseService],
  exports: [ReleaseService],
})
export class ReleaseModule {}

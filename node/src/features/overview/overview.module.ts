import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { DirectoryModule } from '../directory/directory.module.js';
import { OverviewController } from './overview.controller.js';
import { OverviewService } from './overview.service.js';

/** 여러 프로젝트의 것을 한데 모아 내놓아요. */
@Module({
  imports: [AccountModule, DirectoryModule],
  controllers: [OverviewController],
  providers: [OverviewService],
})
export class OverviewModule {}

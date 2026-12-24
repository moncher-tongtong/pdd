import { Module } from '@nestjs/common';
import { SharedModule } from '../../infrastructure/sqlite/shared.module.js';
import { AccountModule } from '../account/account.module.js';
import { DirectoryModule } from '../directory/directory.module.js';
import { OrganizationController } from './organization.controller.js';
import { OrganizationService } from './organization.service.js';

/** 모든 워크스페이스에 걸친 것을 서버를 띄운 사람이 다뤄요. */
@Module({
  imports: [SharedModule, AccountModule, DirectoryModule],
  controllers: [OrganizationController],
  providers: [OrganizationService],
})
export class OrganizationModule {}

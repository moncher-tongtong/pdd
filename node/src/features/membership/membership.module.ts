import { Module } from '@nestjs/common';
import { SharedModule } from '../../infrastructure/sqlite/shared.module.js';
import { AccountModule } from '../account/account.module.js';
import { DirectoryModule } from '../directory/directory.module.js';
import { MembershipController } from './membership.controller.js';
import { MembershipService } from './membership.service.js';

/** 워크스페이스에 누가 있고 어떤 프로젝트가 있는지 보여 주고, 사람을 들이고 내보내요. */
@Module({
  imports: [SharedModule, AccountModule, DirectoryModule],
  controllers: [MembershipController],
  providers: [MembershipService],
})
export class MembershipModule {}

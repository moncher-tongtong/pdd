import { Module } from '@nestjs/common';
import { SqliteAdminModule } from '../../infrastructure/sqlite/sqlite-admin.module.js';
import { SignInModule } from '../sign-in/sign-in.module.js';
import { AdminController } from './admin.controller.js';
import { AdminSessionService } from './admin-session.service.js';
import { AdminSignInController } from './admin-sign-in.controller.js';
import { AdminService } from './admin.service.js';

/** 서비스를 운영하는 사람이 조직과 사람을 봐요. */
@Module({
  imports: [SqliteAdminModule, SignInModule],
  controllers: [AdminController, AdminSignInController],
  providers: [AdminService, AdminSessionService],
})
export class AdminModule {}

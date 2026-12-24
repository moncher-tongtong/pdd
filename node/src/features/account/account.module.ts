import { Module } from '@nestjs/common';
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { SharedModule } from '../../infrastructure/sqlite/shared.module.js';
import { AccountController } from './account.controller.js';
import { AccountMiddleware } from './account.middleware.js';
import { AccountService } from './account.service.js';

/** 계정을 만들고 로그인해요. 누가 부른 요청인지도 여기서 정해요. */
@Module({
  imports: [SharedModule],
  controllers: [AccountController],
  providers: [AccountService],
  exports: [AccountService],
})
export class AccountModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AccountMiddleware).forRoutes('*path');
  }
}

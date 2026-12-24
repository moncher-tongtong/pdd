import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AccountService, acting } from './account.service.js';

/** 요청을 처리하는 동안 누가 쓰고 있는지 알 수 있게 해요. */
@Injectable()
export class AccountMiddleware implements NestMiddleware {
  constructor(private readonly accountService: AccountService) {}

  use(request: Request, _response: Response, next: NextFunction): void {
    acting.run({ member: this.accountService.callerOf(request) }, next);
  }
}

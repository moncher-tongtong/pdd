import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { isLocal } from '../team/team.guard.js';
import { acting } from '../team/team.service.js';
import { AccountService } from './account.service.js';

export const tokenIn = ({ headers }: Request, cookie: string): string | undefined =>
  headers.cookie
    ?.split('; ')
    .find((pair) => pair.startsWith(`${cookie}=`))
    ?.slice(cookie.length + 1);

/** 요청을 처리하는 동안 누가 쓰고 있는지 알 수 있게 해요. */
@Injectable()
export class AccountMiddleware implements NestMiddleware {
  constructor(private readonly accountService: AccountService) {}

  use(request: Request, _response: Response, next: NextFunction): void {
    const token = tokenIn(request, this.accountService.cookie);
    acting.run({ member: this.accountService.memberOf(token, isLocal(request)) }, next);
  }
}

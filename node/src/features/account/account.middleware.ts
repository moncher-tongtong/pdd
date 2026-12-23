import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { isLocal } from '../team/team.guard.js';
import { acting } from '../team/team.service.js';
import { AccountService } from './account.service.js';

/** 쿠키는 포트를 가리지 않아서, 한 컴퓨터에 뜬 여러 서버의 로그인이 섞이지 않게 앱 저장소마다 이름을 달리해요. */
export const COOKIE = `pdd_${createHash('sha256').update(process.cwd()).digest('hex').slice(0, 8)}`;

export const tokenIn = ({ headers }: Request): string | undefined =>
  headers.cookie
    ?.split('; ')
    .find((pair) => pair.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);

/** 요청을 처리하는 동안 누가 쓰고 있는지 알 수 있게 해요. */
@Injectable()
export class AccountMiddleware implements NestMiddleware {
  constructor(private readonly accountService: AccountService) {}

  use(request: Request, _response: Response, next: NextFunction): void {
    acting.run({ member: this.accountService.memberOf(tokenIn(request), isLocal(request)) }, next);
  }
}

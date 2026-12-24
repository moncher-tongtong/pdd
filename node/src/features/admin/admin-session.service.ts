import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Settings } from '../../settings.js';
import { cookieIn } from '../../utils/cookie.util.js';
import { secret } from '../sign-in/sign-in.service.js';
import { OPERATOR_COOKIE, OPERATOR_SECONDS } from './constants/admin.constant.js';
import type { Operator } from './entities/admin.entity.js';

/** 로그인한 운영자예요. 몇 사람뿐이라 메모리에만 둬서, 서버를 다시 띄우면 다시 로그인해요. */
@Injectable()
export class AdminSessionService {
  private readonly sessions = new Map<string, { operator: Operator; expiresAt: number }>();

  constructor(private readonly settings: Settings) {}

  /** 운영자가 아니면 없어요. */
  open(operator: Operator): string | undefined {
    if (!this.isListed(operator)) return undefined;
    const token = secret();
    this.sessions.set(token, { operator, expiresAt: Date.now() + OPERATOR_SECONDS * 1000 });
    return token;
  }

  operatorOf(request: Request): Operator | undefined {
    const session = this.sessions.get(cookieIn(request, OPERATOR_COOKIE) ?? '');
    return session && session.expiresAt > Date.now() && this.isListed(session.operator)
      ? session.operator
      : undefined;
  }

  close(request: Request): void {
    this.sessions.delete(cookieIn(request, OPERATOR_COOKIE)!);
  }

  private isListed({ id }: Operator): boolean {
    return this.settings.admin.operators.includes(id);
  }
}

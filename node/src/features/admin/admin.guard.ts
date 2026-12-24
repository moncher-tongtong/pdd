import { createParamDecorator, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { Settings } from '../../settings.js';
import { AdminSessionService } from './admin-session.service.js';
import type { Operator } from './entities/admin.entity.js';

const operators = new WeakMap<Request, Operator>();

const requestIn = (context: ExecutionContext): Request => context.switchToHttp().getRequest<Request>();

/** 운영자만 들여보내요. 바꾸는 것은 운영자 화면에서 누른 것만 받아요. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly adminSessionService: AdminSessionService,
    private readonly settings: Settings,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = requestIn(context);
    const operator = this.adminSessionService.operatorOf(request);
    if (!operator) throw new UnauthorizedException('운영자로 로그인해야 해요.');
    if (request.method !== 'GET' && request.headers.origin !== new URL(this.settings.admin.url).origin)
      throw new ForbiddenException('운영자 화면에서만 바꿀 수 있어요.');
    operators.set(request, operator);
    return true;
  }
}

/** 가드가 들여보낸 운영자예요. */
export const CurrentOperator = createParamDecorator((_: unknown, context: ExecutionContext): Operator =>
  operators.get(requestIn(context))!,
);

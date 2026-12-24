import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { Root } from '../../place.js';
import { isLocal } from '../../utils/loopback.util.js';

/**
 * 서버를 띄운 사람이 이 컴퓨터에서 부른 것만 들여보내요.
 *
 * 맡은 폴더에서는 그 사람의 권한으로 도구와 에이전트가 돌아요. 이 컴퓨터를 함께 쓰는 다른 사용자는 열쇠를 적은 파일을 읽지 못해요.
 */
@Injectable()
export class HostGuard implements CanActivate {
  constructor(private readonly root: Root) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (isLocal(request) && request.headers.authorization === `Bearer ${this.root.key}`) return true;
    throw new UnauthorizedException('서버를 띄운 사람만 할 수 있어요.');
  }
}

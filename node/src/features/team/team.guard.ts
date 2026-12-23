import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { acting } from './team.service.js';

const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];
const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

const isLoopback = (url: string): boolean => LOOPBACK.includes(URL.parse(url)?.hostname ?? '');

/**
 * 서버를 띄운 컴퓨터에서 부른 것이에요.
 *
 * Host는 부르는 쪽이 적는 값이라 그것만 믿지 않아요. 자기 도메인을 이 컴퓨터로 돌려 부르는 웹사이트를 막는 데 써요.
 */
export const isLocal = ({ headers, socket }: Request): boolean =>
  isLoopback(`http://${headers.host}`) && LOOPBACK_ADDRESSES.includes(socket.remoteAddress ?? '');

const headersOf = (context: ExecutionContext): Request['headers'] =>
  context.switchToHttp().getRequest<Request>().headers;

/** 다른 웹사이트가 브라우저를 시켜 부르는 것을 막아요. 개발할 때는 화면이 이 컴퓨터의 다른 포트에 떠요. */
function assertOwnOrigin({ host, origin }: Request['headers']): void {
  if (origin === undefined || URL.parse(origin)?.host === host) return;
  if (isLoopback(origin) && isLoopback(`http://${host}`)) return;
  throw new ForbiddenException('다른 웹사이트에서는 부를 수 없어요.');
}

@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    assertOwnOrigin(headersOf(context));
    return true;
  }
}

/** 누구인지 아는 사람만 들여보내요. 대화는 앱의 코드를 읽고 결정은 그 사람의 이름으로 남아요. */
@Injectable()
export class TeamGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    assertOwnOrigin(headersOf(context));
    if (acting.getStore()?.member) return true;
    throw new UnauthorizedException('로그인해야 해요.');
  }
}

/** 스캐너처럼 서버를 띄운 컴퓨터에서 도는 도구만 들여보내요. */
@Injectable()
export class LocalGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    assertOwnOrigin(headersOf(context));
    if (isLocal(context.switchToHttp().getRequest<Request>())) return true;
    throw new ForbiddenException('서버를 띄운 컴퓨터에서만 할 수 있어요.');
  }
}

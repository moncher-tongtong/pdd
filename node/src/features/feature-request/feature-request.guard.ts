import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

const isLoopback = (url: string): boolean => URL.canParse(url) && LOOPBACK.includes(new URL(url).hostname);

/**
 * 이 컴퓨터에서 연 화면만 요청을 다루게 해요.
 *
 * 요청은 에이전트를 돌리고 앱을 배포해요. 다른 웹사이트가 브라우저를 시켜 이 서버를 부르거나(`Origin`), 자기
 * 도메인을 이 컴퓨터로 돌려 부르는 것(`Host`)을 막아요.
 */
@Injectable()
export class FeatureRequestGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { host, origin } = context.switchToHttp().getRequest<Request>().headers;
    if (isLoopback(`http://${host}`) && (origin === undefined || isLoopback(origin))) return true;
    throw new ForbiddenException('기능 요청은 서버를 띄운 컴퓨터에서만 다룰 수 있어요');
  }
}

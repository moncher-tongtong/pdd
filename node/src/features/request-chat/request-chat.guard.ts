import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];

const isLoopback = (url: string): boolean => LOOPBACK.includes(URL.parse(url)?.hostname ?? '');

/**
 * 이 컴퓨터에서 연 화면만 대화하게 해요.
 *
 * 대화는 앱의 코드를 읽고 서버를 띄운 사람의 Claude 사용량을 써요. 다른 웹사이트가 브라우저를 시켜 이 서버를
 * 부르거나(`Origin`), 자기 도메인을 이 컴퓨터로 돌려 부르는 것(`Host`)을 막아요.
 */
@Injectable()
export class RequestChatGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { host, origin } = context.switchToHttp().getRequest<Request>().headers;
    if (isLoopback(`http://${host}`) && (origin === undefined || isLoopback(origin))) return true;
    throw new ForbiddenException('대화는 서버를 띄운 컴퓨터에서만 할 수 있어요.');
  }
}

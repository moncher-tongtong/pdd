import { Injectable } from '@nestjs/common';
import type { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { isOlder } from '../../utils/version.util.js';
import { OLDEST_VERSION } from './constants/runner.constant.js';
import { RunnerService } from './runner.service.js';

/** 판을 적어 보낸 앱과 러너가 너무 오래됐으면 받지 않아요. 브라우저는 판을 적지 않아요. */
export function refuseOutdated({ headers }: Request, response: Response, next: NextFunction): void {
  const version = headers['pdd-version'];
  if (typeof version !== 'string' || !isOlder(version, OLDEST_VERSION)) return next();
  response.status(426).json({ message: 'Nod 버전이 오래됐어요. 최신 버전으로 업데이트해 주세요.' });
}

/** 로그인이 살아 있는 Mac만 들여보내요. 큰 글을 읽기 전에 걸러야 해서 가드가 아니에요. */
@Injectable()
export class RunnerMiddleware implements NestMiddleware {
  constructor(private readonly runnerService: RunnerService) {}

  use(request: Request, response: Response, next: NextFunction): void {
    response.locals.runner = this.runnerService.callerOf(request);
    if (response.locals.runner) return next();
    response.status(401).json({ message: '로그인이 풀렸어요. Nod에서 다시 로그인해 주세요.' });
  }
}

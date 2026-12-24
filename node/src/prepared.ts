import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { ProjectApps } from './project-apps.js';
import { serverAt } from './server.module.js';
import type { Settings } from './settings.js';
import { isLoopback } from './utils/loopback.util.js';

/** 아직 듣지 않는 서버예요. */
export async function prepared(settings: Settings): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(serverAt(settings), {
    // 맵의 변경을 기다리는 화면이 붙어 있어도 바로 꺼져요.
    forceCloseConnections: true,
    logger: ['fatal', 'error', 'warn'],
  });
  protect(app, settings.url);
  app.use('/projects/:id', app.get(ProjectApps).handle);
  return app.init();
}

/** 누가 불렀는지 알아보기 전에 거를 것을 걸러요. */
function protect(app: NestExpressApplication, url: string): void {
  const { hostname } = new URL(url);
  // 웹사이트가 자기 도메인을 이 서버로 돌려(DNS rebinding) 방문한 사람의 브라우저에서 읽으면 Origin이 실리지 않아서 가드를 지나요.
  app.use(({ headers }: Request, response: Response, next: NextFunction) => {
    if (URL.parse(`http://${headers.host}`)?.hostname === hostname) return next();
    response.status(403).json({ message: `이 서버는 ${url} 주소로만 열 수 있어요.` });
  });
  // 기능이 많은 앱은 정의와 구조가 몇 MB예요. 로그인하지 않고 보내는 것은 이 컴퓨터의 스캐너뿐이라, 밖에서 온 큰 글은 읽지 않아요.
  app.useBodyParser('json', {
    limit: '20mb',
    type: (request) => isLoopback(request.socket) && Boolean((request as Request).is('json')),
  });
  app.useBodyParser('json', { limit: '1mb' });
}

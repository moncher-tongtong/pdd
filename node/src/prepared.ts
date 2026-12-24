import type { INestApplicationContext, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { adminAt } from './admin.module.js';
import { refuseOutdated, RunnerMiddleware } from './features/runner/runner.middleware.js';
import { SharedDatabase } from './infrastructure/sqlite/shared-database.js';
import { ProjectApps } from './project-apps.js';
import { serverAt } from './server.module.js';
import type { Settings } from './settings.js';

/** 운영자 화면이 다른 곳의 스크립트를 부르거나 다른 사이트의 틀 안에 뜨지 못하게 해요. */
const ADMIN_POLICY = "default-src 'self'; frame-ancestors 'none'; base-uri 'none'";

const OPTIONS: NestApplicationOptions = {
  // 맵의 변경을 기다리는 화면이 붙어 있어도 바로 꺼져요.
  forceCloseConnections: true,
  logger: ['fatal', 'error', 'warn'],
};

/** 아직 듣지 않는 서버예요. */
export async function prepared(settings: Settings): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(serverAt(settings), OPTIONS);
  protect(app, settings.url);
  app.use('/projects/:id', app.get(ProjectApps).handle);
  return app.init();
}

/** 아직 듣지 않는 운영자 서버예요. `server`가 연 데이터를 함께 쓰고, 고객이 부르는 주소와 섞이지 않게 포트를 따로 써요. */
export async function preparedAdmin(
  settings: Settings,
  server: INestApplicationContext,
): Promise<NestExpressApplication> {
  const module = adminAt(settings, server.get(SharedDatabase), server.get(ProjectApps));
  const app = await NestFactory.create<NestExpressApplication>(module, OPTIONS);
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Content-Security-Policy', ADMIN_POLICY);
    next();
  });
  app.use(onlyAt(settings.admin.url));
  return app.init();
}

/** 누가 불렀는지 알아보기 전에 거를 것을 걸러요. */
function protect(app: NestExpressApplication, url: string): void {
  app.use(onlyAt(url));
  app.use(refuseOutdated);
  const runners = app.get(RunnerMiddleware);
  app.use('/runner', runners.use.bind(runners));
  // 기능이 많은 앱은 정의와 구조가 몇 MB예요. 열쇠를 확인한 Mac이 보낸 것만 크게 받아요.
  app.useBodyParser('json', {
    limit: '20mb',
    type: (message) => {
      const request = message as Request;
      return request.res!.locals.runner !== undefined && Boolean(request.is('json'));
    },
  });
  app.useBodyParser('json', { limit: '1mb' });
}

/** 웹사이트가 자기 도메인을 이 서버로 돌려(DNS rebinding) 방문한 사람의 브라우저에서 읽으면 Origin이 실리지 않아서 가드를 지나요. */
function onlyAt(url: string): RequestHandler {
  const { hostname } = new URL(url);
  return ({ headers }, response, next) => {
    if (URL.parse(`http://${headers.host}`)?.hostname === hostname) return next();
    response.status(403).json({ message: `이 서버는 ${url} 주소로만 열 수 있어요.` });
  };
}

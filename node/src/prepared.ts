import type { INestApplicationContext, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { adminAt } from './admin.module.js';
import { MapSyncMiddleware } from './features/map-sync/map-sync.middleware.js';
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

/** 서버와 운영자 서버를 함께 띄워요. `host`를 주지 않으면 이 컴퓨터의 모든 주소에서 받아요. */
export async function serve(
  settings: Settings,
  { port, adminPort, host, web }: { port: number; adminPort: number; host?: string; web?: string },
): Promise<void> {
  // 프로젝트 하나에서 놓친 실패가 다른 프로젝트까지 끄지 않게 해요.
  process.on('unhandledRejection', (reason) => console.error(reason));
  const listen = (app: NestExpressApplication, at: number): Promise<unknown> =>
    host ? app.listen(at, host) : app.listen(at);
  const app = await prepared(settings);
  app.enableShutdownHooks([], { useProcessExit: true });
  await listen(app, port);
  console.log(`서버를 실행했어요: ${settings.url}`);
  await listen(await preparedAdmin(settings, app, web), adminPort);
  console.log(`운영자 서버를 실행했어요: ${adminPort}번 포트`);
}

/** 아직 듣지 않는 서버예요. */
export async function prepared(settings: Settings): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(serverAt(settings), OPTIONS);
  const database = app.get(SharedDatabase);
  // 열지 못하는 파일이면 뜨기 전에 까닭을 알리고 멈춰요.
  database.all('SELECT 1');
  app.use('/healthz', healthOf(database));
  protect(app, settings.url);
  app.use('/projects/:id', app.get(ProjectApps).handle);
  return app.init();
}

/**
 * 아직 듣지 않는 운영자 서버예요. `server`가 연 데이터를 함께 쓰고, 고객이 부르는 주소와 섞이지 않게 포트를 따로 써요.
 *
 * `web`은 운영자 화면을 빌드한 폴더예요. 개발할 때는 Vite가 화면을 내놓아서 주지 않아요.
 */
export async function preparedAdmin(
  settings: Settings,
  server: INestApplicationContext,
  web?: string,
): Promise<NestExpressApplication> {
  const database = server.get(SharedDatabase);
  const module = adminAt(settings, database, server.get(ProjectApps));
  const app = await NestFactory.create<NestExpressApplication>(module, OPTIONS);
  app.use('/healthz', healthOf(database));
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Content-Security-Policy', ADMIN_POLICY);
    next();
  });
  app.use(onlyAt(settings.admin.url));
  if (web) app.useStaticAssets(web);
  return app.init();
}

/** 서버가 떠서 데이터베이스를 열어 뒀는지 답해요. 열어 둔 파일이 깨지거나 사라진 것은 몰라요. 살피는 쪽은 IP로도 불러서, 어느 이름으로 왔는지 보기 전에 답해요. */
const healthOf =
  (database: SharedDatabase): RequestHandler =>
  (_request, response) => {
    database.all('SELECT 1');
    response.sendStatus(200);
  };

/** 누가 불렀는지 알아보기 전에 거를 것을 걸러요. */
function protect(app: NestExpressApplication, url: string): void {
  app.use(onlyAt(url));
  app.use(refuseOutdated);
  const runners = app.get(RunnerMiddleware);
  app.use('/runner', runners.use.bind(runners));
  const ci = app.get(MapSyncMiddleware);
  app.use('/ci/projects/:id/map', ci.use.bind(ci));
  // 기능이 많은 앱은 정의와 구조가 몇 MB예요. 누구인지 확인한 Mac과 CI가 보낸 것만 크게 받아요.
  app.useBodyParser('json', {
    limit: '20mb',
    type: (message) => {
      const request = message as Request;
      const { runner, isFromCi } = request.res!.locals;
      return (runner !== undefined || isFromCi === true) && Boolean(request.is('json'));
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

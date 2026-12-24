import { isIP } from 'node:net';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { DirectoryService } from '../features/directory/directory.service.js';
import { home } from '../place.js';
import type { Root } from '../place.js';
import { ProjectApps } from '../project-apps.js';
import { serverAt } from '../server.module.js';
import { isLoopback } from '../utils/loopback.util.js';

interface Serving {
  port: number;
  host: string;
  /** IP 주소와 `.local`이 아닌 이름으로 열 때의 도메인이에요. */
  name?: string;
}

/** 모든 주소에서 듣는다는 뜻이라 붙을 수 있는 주소가 아니에요. */
const EVERYWHERE = ['0.0.0.0', '::'];

/** `folder`를 맡고, 이 컴퓨터에서 그 프로젝트를 열 주소를 돌려줘요. */
export async function serve(folder: string, { port, host, name }: Serving): Promise<string> {
  // 프로젝트 하나에서 놓친 실패가 다른 프로젝트까지 끄지 않게 해요.
  process.on('unhandledRejection', (reason) => console.error(reason));
  const app = await prepared(home(), name);
  app.enableShutdownHooks([], { useProcessExit: true });
  const { id } = app.get(DirectoryService).register(folder);
  await app.listen(port, host);
  const { port: opened } = app.getHttpServer().address() as { port: number };
  const url = `http://${EVERYWHERE.includes(host) ? '127.0.0.1' : host}:${opened}`;
  app.get(ProjectApps).url = url;
  return `${url}/projects/${id}/`;
}

/** 아직 듣지 않는 서버예요. */
export async function prepared(root: Root, name?: string): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(serverAt(root), {
    // 맵의 변경을 기다리는 화면이 붙어 있어도 바로 꺼져요.
    forceCloseConnections: true,
    logger: ['fatal', 'error', 'warn'],
  });
  protect(app, name);
  app.use('/projects/:id', app.get(ProjectApps).handle);
  return app.init();
}

/** 누가 불렀는지 알아보기 전에 거를 것을 걸러요. */
function protect(app: NestExpressApplication, name?: string): void {
  app.use(({ headers }: Request, response: Response, next: NextFunction) => {
    if (isOwnName(headers.host, name)) return next();
    response.status(403).json({
      message:
        '이 이름으로는 열 수 없어요. IP 주소나 .local 이름으로 열거나, 서버를 띄울 때 --name에 적어요.',
    });
  });
  // 기능이 많은 앱은 정의와 구조가 몇 MB예요. 로그인하지 않고 보내는 것은 이 컴퓨터의 스캐너뿐이라, 밖에서 온 큰 글은 읽지 않아요.
  app.useBodyParser('json', {
    limit: '20mb',
    type: (request) => isLoopback(request.socket) && Boolean((request as Request).is('json')),
  });
  app.useBodyParser('json', { limit: '1mb' });
}

/**
 * 웹사이트가 자기 도메인을 이 서버로 돌려(DNS rebinding) 방문한 사람의 브라우저에서 읽으면 Origin이 실리지 않아서 가드를 지나요.
 * 그래서 공개 DNS가 돌릴 수 없는 IP 주소, `localhost`처럼 점이 없는 이름, `.local`, 그리고 띄울 때 적은 도메인만 받아요.
 */
function isOwnName(host: string | undefined, name?: string): boolean {
  const own = URL.parse(`http://${host}`)?.hostname;
  if (own === undefined) return false;
  return isIP(own) > 0 || !own.includes('.') || own.endsWith('.local') || own === name;
}

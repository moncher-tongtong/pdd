import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { RequestListener, Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { prepared } from '../src/commands/serve.command.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { Root } from '../src/place.js';
import { ProjectApps } from '../src/project-apps.js';

/** 이 컴퓨터가 아닌 기기의 주소예요. */
export const PHONE = '192.168.0.7';

export interface Served {
  app: INestApplication;
  server: Server;
  folder: string;
  /** 그 폴더의 프로젝트가 붙은 주소예요. */
  at: string;
  /** 앱 저장소를 하나 더 맡기고 그 프로젝트가 붙은 주소를 돌려줘요. */
  register: (name: string) => string;
  close: () => Promise<void>;
}

/** 임시 폴더를 데이터 폴더로 쓰는 서버예요. `address`의 기기에서 부른 것처럼 받아요. */
export async function served({
  address = '127.0.0.1',
  name,
}: { address?: string; name?: string } = {}): Promise<Served> {
  const root = mkdtempSync(join(tmpdir(), 'pdd-served-'));
  const app = await prepared(new Root(join(root, 'home')), name);
  const register = (name: string): string => {
    const folder = join(root, 'apps', name);
    mkdirSync(join(folder, 'product'), { recursive: true });
    writeFileSync(join(folder, 'product', 'map.json'), '{}');
    return `/projects/${app.get(DirectoryService).register(folder).id}`;
  };
  const handle = app.getHttpAdapter().getInstance() as RequestListener;
  const server = createServer((request, response) => {
    Object.defineProperty(request.socket, 'remoteAddress', { value: address, configurable: true });
    handle(request, response);
  });
  return {
    app,
    server,
    folder: join(root, 'apps', 'Shop'),
    at: register('Shop'),
    register,
    close: async () => {
      server.close();
      server.closeAllConnections();
      await app.close();
      rmSync(root, { recursive: true });
    },
  };
}

/** `at`에 붙인 프로젝트의 앱이에요. */
export async function projectAt({ app }: Served, at: string): Promise<INestApplication> {
  const place = app.get(DirectoryService).place(at.slice('/projects/'.length))!;
  return (await app.get(ProjectApps).opened(place)).app;
}

/** 적어 둔 모든 요청을 `get /api/map`처럼 돌려줘요. */
export const calls = ({ paths }: OpenAPIObject, at = ''): string[] =>
  Object.entries(paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => `${method} ${at}${path}`),
  );

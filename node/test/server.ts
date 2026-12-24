import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { RequestListener, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import { FakeGitHub } from '../src/dev/fake-github.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { prepared } from '../src/prepared.js';
import { ProjectApps } from '../src/project-apps.js';
import { Settings } from '../src/settings.js';
import { challengeOf, secret } from '../src/features/sign-in/sign-in.service.js';

/** 이 컴퓨터가 아닌 기기의 주소예요. */
export const PHONE = '192.168.0.7';

export interface Served {
  app: INestApplication;
  server: Server;
  gitHub: FakeGitHub;
  settings: Settings;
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
  url = 'http://127.0.0.1',
}: { address?: string; url?: string } = {}): Promise<Served> {
  const root = mkdtempSync(join(tmpdir(), 'pdd-served-'));
  const gitHub = new FakeGitHub();
  await once(gitHub.server.listen(0, '127.0.0.1'), 'listening');
  const web = `http://127.0.0.1:${(gitHub.server.address() as AddressInfo).port}`;
  const settings = new Settings(join(root, 'home'), url, { id: 'pdd', secret: 'secret', web, api: web });
  const app = await prepared(settings);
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
    gitHub,
    settings,
    folder: join(root, 'apps', 'Shop'),
    at: register('Shop'),
    register,
    close: async () => {
      for (const each of [server, gitHub.server]) {
        each.close();
        each.closeAllConnections();
      }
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

/** 앱이 연 브라우저가 서버를 거쳐 GitHub으로 가요. `cookie`는 그 브라우저에 남은 것이에요. */
export async function begun(on: Served, verifier: string): Promise<{ cookie: string; asked: URL }> {
  const { headers } = await request(on.server)
    .get('/sign-in/github')
    .query({ challenge: challengeOf(verifier) })
    .set('Host', new URL(on.settings.url).host)
    .expect(302);
  return { cookie: headers['set-cookie'][0].split(';')[0], asked: new URL(headers.location) };
}

/** GitHub의 화면에서 `login`으로 로그인하면 돌아갈 주소예요. */
export async function chosen(asked: URL, login: string): Promise<URL> {
  await expect(fetch(asked)).resolves.toMatchObject({ status: 200 });
  const choice = new URL(asked);
  choice.pathname = '/choose';
  choice.searchParams.set('login', login);
  const { headers } = await fetch(choice, { redirect: 'manual' });
  return new URL(headers.get('Location')!);
}

/** GitHub이 돌려보낸 브라우저를 서버가 앱으로 보낸 주소예요. */
export async function returned(on: Served, cookie: string, callback: URL): Promise<URL> {
  const { headers } = await request(on.server)
    .get(`${callback.pathname}${callback.search}`)
    .set({ Host: callback.host, Cookie: cookie })
    .expect(302);
  return new URL(headers.location);
}

/** 앱과 브라우저가 하는 대로 GitHub에 다녀와 로그인하고, 앱에 남은 쿠키를 돌려줘요. */
export async function signedIn(on: Served, login: string): Promise<string> {
  const verifier = secret();
  const { cookie, asked } = await begun(on, verifier);
  const back = await returned(on, cookie, await chosen(asked, login));
  const { headers } = await request(on.server)
    .post('/api/session')
    .set('Host', new URL(on.settings.url).host)
    .send({ code: back.searchParams.get('code'), verifier })
    .expect(201);
  return headers['set-cookie'][0].split(';')[0];
}

/** 적어 둔 모든 요청을 `get /api/map`처럼 돌려줘요. */
export const calls = ({ paths }: OpenAPIObject, at = ''): string[] =>
  Object.entries(paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => `${method} ${at}${path}`),
  );

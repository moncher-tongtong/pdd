import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { RequestListener, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import { actionsToken, FakeGitHub, fakeId } from '../src/dev/fake-github.js';
import { admitted, seeded } from './seed.js';
import type { Seed } from './seed.js';
import { CodeStructureService } from '../src/features/code-structure/code-structure.service.js';
import type { CodeStructure } from '../src/features/code-structure/entities/code-structure.entity.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { FeatureRequestService } from '../src/features/feature-request/feature-request.service.js';
import type { Prd } from '../src/features/request-prd/entities/request-prd.entity.js';
import { RequestPrdRepository } from '../src/features/request-prd/interfaces/request-prd-repository.interface.js';
import { RunnerService } from '../src/features/runner/runner.service.js';
import { TaskRepository } from '../src/features/task/interfaces/task-repository.interface.js';
import { prepared } from '../src/prepared.js';
import { ProjectApps } from '../src/project-apps.js';
import { Settings } from '../src/settings.js';
import { challengeOf, secret } from '../src/features/sign-in/sign-in.service.js';

/** 확정을 기다리는 PRD예요. */
export const PRD: Prd = {
  line: { id: 'photo', label: '사진', goal: '사진을 남기고 싶어요.' },
  product: { id: 'share', label: '공유', problem: '혼자만 봐요.' },
  can: '사용자가 친구에게 사진을 보낼 수 있어요.',
  hypothesis: '그래서 사용자가 친구를 데려올 거예요.',
  rules: [{ id: 'one-friend', text: '한 번에 한 명에게 보내요.', check: 'test' }],
  screens: [],
  excluded: [],
  events: ['친구에게 보내기'],
  decided: [],
  asks: [],
  open: [],
};

export interface Served extends Seed {
  app: INestApplication;
  server: Server;
  gitHub: FakeGitHub;
  settings: Settings;
  /** 민지가 만든 첫 프로젝트가 붙은 주소예요. */
  at: string;
  /** 이 사람이 프로젝트를 만들 때 이은 Mac의 id예요. */
  macOf: (person: string) => string;
  /** 프로젝트를 하나 더 만들고 그것이 붙은 주소를 돌려줘요. */
  register: (name: string, seed?: Seed) => string;
  /** 주소는 그대로 두고 서버를 껐다가 다시 띄워요. `meanwhile`은 꺼져 있는 동안 할 것이에요. */
  restart: (meanwhile?: () => void) => Promise<void>;
  /** 서버를 닫기 전에 할 것이에요. */
  closing: (() => void)[];
  close: () => Promise<void>;
}

/** 임시 폴더를 데이터 폴더로 쓰고, 민지가 프로젝트를 하나 만든 서버예요. */
export async function served({ url = 'http://127.0.0.1' }: { url?: string } = {}): Promise<Served> {
  const root = mkdtempSync(join(tmpdir(), 'pdd-served-'));
  const gitHub = new FakeGitHub();
  await once(gitHub.server.listen(0, '127.0.0.1'), 'listening');
  const web = `http://127.0.0.1:${(gitHub.server.address() as AddressInfo).port}`;
  const settings = new Settings(
    join(root, 'home'),
    url,
    { id: 'pdd', secret: 'secret', web, api: web, actions: web },
    { url: 'http://127.0.0.1', operators: [fakeId('operator')] },
  );
  const app = await prepared(settings);
  const minji = seeded(app);
  const macs = new Map<string, string>();
  const macOf = (person: string): string => {
    const known = macs.get(person);
    if (known) return known;
    const id = randomUUID();
    admitted(on.app, person, id, 'Mac');
    macs.set(person, id);
    return id;
  };
  const register = (name: string, { person, workspace }: Seed = minji): string => {
    const form = { workspace, name, runner: macOf(person) };
    return `/projects/${on.app.get(RunnerService).start(form, person).id}`;
  };
  const server = createServer((request, response) => {
    (on.app.getHttpAdapter().getInstance() as RequestListener)(request, response);
  });
  const on: Served = {
    ...minji,
    app,
    server,
    gitHub,
    settings,
    at: '',
    macOf,
    register,
    restart: async (meanwhile) => {
      await on.app.close();
      meanwhile?.();
      on.app = await prepared(settings);
    },
    closing: [],
    close: async () => {
      for (const act of on.closing) act();
      for (const each of [server, gitHub.server]) {
        each.close();
        each.closeAllConnections();
      }
      await on.app.close();
      rmSync(root, { recursive: true });
    },
  };
  on.at = register('Shop');
  return on;
}

/** `at`에 붙인 프로젝트의 앱이에요. */
export async function projectAt({ app }: Served, at: string): Promise<INestApplication> {
  const place = app.get(DirectoryService).place(at.slice('/projects/'.length))!;
  return (await app.get(ProjectApps).opened(place)).app;
}

/** `by`가 자기 프로젝트에 확정을 기다리는 PRD가 있는 요청을 열어요. 적지 않으면 민지의 Shop이에요. */
export async function raised(
  on: Served,
  {
    by: { at, person } = on,
    id = 'share',
    text = '공유',
    participants = [person],
    prd = PRD,
  }: {
    by?: Pick<Served, 'at' | 'person'>;
    id?: string;
    text?: string;
    participants?: string[];
    prd?: Prd;
  } = {},
): Promise<INestApplication> {
  const app = await projectAt(on, at);
  const opened = { id, label: text, idea: text, author: person, participants, direct: false };
  app.get(FeatureRequestService).open(opened);
  const prds = app.get<RequestPrdRepository>(RequestPrdRepository);
  prds.add(id, prd);
  const { version: prdVersion } = prds.latest(id)!;
  const asked = { id, kind: 'prd', requestId: id, prdVersion, createdAt: 0 } as const;
  app.get<TaskRepository>(TaskRepository).save({ ...asked, state: 'waiting', votes: [], replaced: [] });
  return app;
}

/** `at`의 프로젝트가 이은 Mac에서 코드의 구조를 받은 것으로 해요. */
export async function scanned(on: Served, at: string, structure: CodeStructure): Promise<void> {
  expect((await projectAt(on, at)).get(CodeStructureService).receive(structure)).toEqual([]);
}

/** 첫 프로젝트의 Mac이 알린 앱의 저장소예요. */
export const REPOSITORY = 'team/shop';

/** `at`의 프로젝트에 앱의 저장소가 GitHub에 있다고 알려요. */
export function hosted(on: Served, at = on.at, repository = REPOSITORY): void {
  const runner = { person: on.person, id: on.macOf(on.person), name: 'Mac' };
  on.app.get(DirectoryService).settleRepository(at.slice('/projects/'.length), runner, repository);
}

/** 앱 저장소의 CI가 `at`의 프로젝트에 맵을 보내요. `by`는 토큰에 적힌 것이에요. */
export async function sentByCi(
  on: Served,
  map: object,
  {
    at = on.at,
    issuer = on.settings.github.actions,
    audience = on.settings.url,
    ...by
  }: { at?: string; issuer?: string; audience?: string; repository?: string; ref?: string } = {},
): Promise<request.Response> {
  const token = await actionsToken(issuer, audience, { repository: REPOSITORY, ...by });
  return request(on.server)
    .put(`/ci${at}/map`)
    .set({ Authorization: `Bearer ${token}` })
    .send(map);
}

/** `served`의 서버를 빈 포트에서 띄우고 그 주소를 돌려줘요. */
export async function listening({ server }: Served): Promise<string> {
  await once(server.listen(0, '127.0.0.1'), 'listening');
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** 이어서 알려 온 것을 하나씩 읽어요. */
export async function* told({ body }: Response): AsyncGenerator<unknown, void> {
  let rest = '';
  for await (const chunk of body!.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop()!;
    for (const line of lines) if (line.startsWith('data: {')) yield JSON.parse(line.slice('data: '.length));
  }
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

/** 운영자 화면에서 GitHub에 다녀와서 돌아간 곳과, 브라우저에 남은 운영자의 쿠키예요. */
export async function entered(
  admin: INestApplication,
  login: string,
): Promise<{ location: string; Cookie?: string; kept: string[] }> {
  const start = await request(admin.getHttpServer()).get('/sign-in/github').expect(302);
  const begin = start.get('Set-Cookie')!;
  const { host, pathname, search } = await chosen(new URL(start.get('Location')!), login);
  const back = request(admin.getHttpServer()).get(`${pathname}${search}`);
  const answer = await back.set({ Host: host, Cookie: begin[0].split(';')[0] }).expect(302);
  const kept = [...begin, ...answer.get('Set-Cookie')!];
  const Cookie = kept.find((cookie) => cookie.startsWith('pdd_operator='))?.split(';')[0];
  return { location: answer.get('Location')!, Cookie, kept };
}

/** 적어 둔 모든 요청을 `get /api/map`처럼 돌려줘요. */
export const calls = ({ paths }: OpenAPIObject, at = ''): string[] =>
  Object.entries(paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => `${method} ${at}${path}`),
  );

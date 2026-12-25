import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Test } from '@nestjs/testing';
import type { TestingModuleBuilder } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { appAt } from '../src/app.module.js';
import { AccountService, acting } from '../src/features/account/account.service.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { ProductMapService } from '../src/features/product-map/product-map.service.js';
import { CodeStructureRepository } from '../src/features/code-structure/interfaces/code-structure-repository.interface.js';
import { ProductDefinitionRepository } from '../src/features/product-definition/interfaces/product-definition-repository.interface.js';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { FOUND, split } from './base.js';
import { FeatureSwitchService } from '../src/features/feature-switch/feature-switch.service.js';
import { FlagSource } from '../src/features/remote-flag/interfaces/flag-source.interface.js';
import { Mac } from '../src/features/runner/interfaces/mac.interface.js';
import { SharedDatabase } from '../src/infrastructure/sqlite/shared-database.js';
import { prepared } from '../src/prepared.js';
import { macIn } from './mac.js';
import { hosted, listening, projectAt, REPOSITORY, sentByCi, served, signedIn } from './server.js';
import type { MapSyncResponse } from '../src/features/directory/interfaces/directory-response.interface.js';
import type { Served } from './server.js';

describe('서버', () => {
  let on: Served;
  let Cookie: string;
  beforeEach(async () => {
    on = await served();
    Cookie = await signedIn(on, 'minji');
    hosted(on);
  });
  afterEach(() => on.close());

  const ask = (method: 'get' | 'post', path: string): request.Test =>
    request(on.server)
      [method](on.at + path)
      .set({ Cookie });

  /** 앱 저장소의 CI가 읽은 것을 보내요. */
  const send = async (map: object, by?: Parameters<typeof sentByCi>[2]): Promise<number> =>
    (await sentByCi(on, map, by)).status;

  const mapSync = async (): Promise<MapSyncResponse> => {
    const { body } = await request(on.server).get('/api/directory').set({ Cookie }).expect(200);
    return body.organizations[0].workspaces[0].projects[0].mapSync;
  };

  it('받은 것이 없으면 무엇을 기다리는지 알려요', async () => {
    const { body } = await ask('get', '/api/map').expect(200);
    expect(body.map).toBeUndefined();
    expect(body.problems).toHaveLength(2);
  });

  it('정의와 구조를 받으면 맵을 내놓아요', async () => {
    expect(await send(split())).toBe(204);
    const { body } = await ask('get', '/api/map').expect(200);
    expect(body.map.features.map((feature: { id: string }) => feature.id)).toEqual(['shoot', 'style']);
    expect(body.problems).toEqual([
      'features (style): 구성요소를 모두 끄는 플래그가 없어서 이 기능을 끌 수 없어요 (camera.dial, styles, store)',
    ]);
  });

  it('서버를 다시 띄워도 맵이 바로 나와요', async () => {
    expect(await send(split())).toBe(204);
    const { body: before } = await ask('get', '/api/map').expect(200);
    const again = await prepared(on.settings);
    const read = request(again.getHttpServer()).get(`${on.at}/api/map`).set({ Cookie });
    const { body } = await read.expect(200);
    await again.close();
    expect(body.map).toBeDefined();
    expect(body).toEqual(before);
  });

  it('깨진 정의는 받아 두고 문제로 보여 줘요', async () => {
    expect(await send({ ...split(), definition: { title: '맵' } })).toBe(204);
    const { body } = await ask('get', '/api/map').expect(200);
    expect(body.map).toBeUndefined();
    expect(body.problems).toContain('$.lines: 꼭 적어야 해요');
    expect(await send({ structure: split().structure })).toBe(204);
    expect((await ask('get', '/api/map').expect(200)).body).toEqual({ problems: ['$: 객체여야 해요'] });
  });

  it('약속한 모양이 아닌 구조는 받지 않아요', async () => {
    const { status, body } = await sentByCi(on, { ...split(), structure: { nodes: [] } });
    expect(status).toBe(400);
    expect(body.message).toContain('$.links: 꼭 적어야 해요');
    expect((await mapSync()).problem).toBeDefined();
  });

  it('새로 받을 때마다 열린 화면에 알려요', async () => {
    let told = 0;
    (await projectAt(on, on.at)).get(ProductMapService).changes.subscribe(() => (told += 1));
    expect(await send(split())).toBe(204);
    expect(told).toBe(2);
  });

  it('프로젝트에 연결한 저장소의 main에서 이 서버로 보낸 것만 받아요', async () => {
    const cafe = on.register('Cafe');
    expect(await send(split(), { at: cafe })).toBe(403);
    hosted(on, cafe, 'team/cafe');
    expect(await send(split(), { at: cafe })).toBe(403);
    expect(await send(split(), { at: '/projects/none' })).toBe(403);
    expect(await send(split(), { ref: 'refs/heads/draft' })).toBe(403);
    expect(await send(split(), { audience: 'https://other.example' })).toBe(401);
    expect(await send(split(), { issuer: 'https://other.example' })).toBe(401);
    await request(on.server).put(`/ci${on.at}/map`).set({ Cookie }).send(split()).expect(401);
    expect((await ask('get', '/api/map').expect(200)).body.map).toBeUndefined();
    expect(await send(split(), { repository: 'Team/Shop' })).toBe(204);
  });

  it('큰 맵도 CI가 보낸 것이면 읽어요', async () => {
    const tests = Array.from({ length: 100_000 }, (_, at) => `Tests/${at}번째`);
    const { definition, structure } = split();
    expect(await send({ definition, structure: { ...structure, tests } })).toBe(204);
  });

  it('CI가 맵을 보내기 전에는 연결되지 않았다고 알리고, 저장소가 바뀌면 다시 연결하게 해요', async () => {
    const { workflow, ...before } = await mapSync();
    expect(before).toEqual({ problem: expect.stringContaining('연결되어 있지 않아요') });
    expect(workflow!.text).toContain(`"${on.settings.url}/ci${on.at}/map"`);
    expect(await send(split())).toBe(204);
    const after = await mapSync();
    expect(after.syncedAt).toBeCloseTo(Date.now() / 1000, -2);
    expect(after.problem).toBeUndefined();
    hosted(on, on.at, 'team/moved');
    expect((await mapSync()).problem).toBe(before.problem);
  });

  it('설정에서 복사한 워크플로로 앱 폴더의 맵을 보내요', async () => {
    const { text } = (await mapSync()).workflow!;
    const script = text.split('run: |\n')[1].replaceAll(`${on.settings.url}/ci`, `${await listening(on)}/ci`);
    const app = mkdtempSync(join(tmpdir(), 'pdd-ci-'));
    on.closing.push(() => rmSync(app, { recursive: true }));
    mkdirSync(join(app, 'product'));
    writeFileSync(join(app, 'product/map.json'), JSON.stringify(split().definition));
    writeFileSync(join(app, 'read.json'), JSON.stringify(split().structure));
    writeFileSync(join(app, 'mise'), '#!/bin/sh\ncat read.json\n', { mode: 0o755 });
    const env = {
      PATH: `${app}:${process.env.PATH}`,
      RUNNER_TEMP: app,
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'token',
      ACTIONS_ID_TOKEN_REQUEST_URL: `${on.settings.github.actions}/actions/token?repository=${REPOSITORY}`,
    };
    await promisify(execFile)('bash', ['-c', script], { cwd: app, env });
    expect((await ask('get', '/api/map').expect(200)).body.map).toBeDefined();
  });

  it('원격을 잇지 않았거나 Mac이 꺼져 있으면 플래그 상태를 모른다고 내놓아요', async () => {
    const structure = {
      ...FOUND,
      flags: [{ name: 'hello', key: 'hello', uses: [{ file: 'A.swift', line: 1 }] }],
    };
    expect(await send({ ...split(), structure })).toBe(204);
    const { body: off } = await ask('get', '/api/flags').expect(200);
    expect(off.notes).toEqual([expect.stringContaining('연결한 Mac의 Nod가 꺼져 있거나 로그아웃돼 있어요.')]);
    const mac = macIn(on, await listening(on), {
      script: { 'flags.read': () => null, 'metrics.read': () => null },
    });
    mac.on();
    await vi.waitFor(() =>
      expect(on.app.get<Mac>(Mac).away(on.at.slice('/projects/'.length))).toBeUndefined(),
    );
    const { body: flags } = await ask('get', '/api/flags').expect(200);
    expect(flags).toEqual({
      flags: [{ key: 'hello', state: 'unknown' }],
      stale: [],
      notes: ['플래그를 읽을 서비스를 연결하지 않았어요'],
    });
    const { body: metrics } = await ask('get', '/api/metrics').expect(200);
    expect(metrics).toEqual({ events: [], notes: ['지표를 읽을 서비스를 연결하지 않았어요'] });
  });

  it('잇는 원격은 바꿔 끼울 수 있어요', async () => {
    const structure = {
      ...FOUND,
      flags: [{ name: 'hello', key: 'hello', uses: [{ file: 'A.swift', line: 1 }] }],
    };
    const flags = await answered('/api/flags', (module) =>
      module
        .overrideProvider(FlagSource)
        .useValue({ read: async () => ({ hello: 'off' }) })
        .overrideProvider(CodeStructureRepository)
        .useValue({ find: () => structure }),
    );
    expect(flags).toMatchObject({ flags: [{ key: 'hello', state: 'off' }] });
  });

  it('웹사이트가 시킨 대화는 받지 않아요', async () => {
    const reply = (headers: Record<string, string>) =>
      ask('post', '/api/requests/none/chat/reply').set(headers);
    for (const Origin of ['https://evil.example', on.settings.url]) await reply({ Origin }).expect(403);
    await reply({ Host: 'evil.example' }).expect(403);
    await reply({}).expect(404);
    const rewrite = ask('post', '/api/requests/none/prd');
    await rewrite.set({ Origin: 'https://evil.example' }).expect(403);
  });

  it('프로젝트 안의 일을 OpenAPI로 적어요', async () => {
    const { paths, components } = describeApi(await projectAt(on, on.at));
    expect(new Set(Object.keys(paths))).toEqual(
      new Set([
        '/api/team/people',
        '/api/team/members/{id}/invite',
        '/api/map',
        '/api/flags',
        '/api/metrics',
        '/api/ideas',
        '/api/ideas/{id}',
        '/api/ideas/{id}/opinions',
        '/api/ideas/{id}/opinions/{opinion}',
        '/api/ideas/{id}/participants/me',
        '/api/ideas/{id}/summary',
        '/api/ideas/{id}/confirmation',
        '/api/requests/{id}',
        '/api/release',
        '/api/release/host',
        '/api/release/key',
        '/api/release/requests/{id}',
        '/api/release/retry',
        '/api/release/setting',
        '/api/requests/statuses',
        '/api/plans',
        '/api/requests/direct',
        '/api/requests/direct/{id}/participants/me',
        '/api/requests/{id}/chat',
        '/api/requests/{id}/chat/messages',
        '/api/requests/{id}/chat/reply',
        '/api/requests/{id}/prd',
        '/api/team',
        '/api/team/roles',
        '/api/team/roles/{id}',
        '/api/team/members',
        '/api/team/members/{id}',
        '/api/team/policies',
        '/api/team/policies/{id}',
        '/api/team/idea-quorum',
        '/api/agent',
        '/api/agent/mine',
        '/api/tasks',
        '/api/tasks/{id}',
        '/api/tasks/{id}/votes',
        '/api/requests/{id}/build',
        '/api/requests/{id}/build/steps',
        '/api/requests/{id}/build/changes',
        '/api/requests/{id}/build/shots/{rule}',
        '/api/requests/{id}/build/merge',
        '/api/requests/{id}/deploy',
        '/api/requests/{id}/records',
        '/api/mute',
      ]),
    );
    expect(paths['/api/map'].get!.operationId).toBe('getMap');
    const schemas = components!.schemas as Record<string, { required?: string[]; properties: object }>;
    expect(schemas.ChartedDto.required).toEqual(['problems']);
    expect(Object.keys(schemas.MapViewDto.properties)).toEqual([
      'title',
      'ranAt',
      'lines',
      'featureCount',
      'products',
      'features',
      'outside',
      'bonds',
      'opened',
      'shapes',
      'roster',
    ]);
    expect(schemas.State).toEqual({ type: 'string', enum: ['fail', 'unknown', 'none', 'pass', 'screen'] });
  });

  it('맵은 저장소에 둔 정의와 구조를 읽어 계산해요', async () => {
    const { definition, structure } = split();
    const map = await answered('/api/map', (module) =>
      module
        .overrideProvider(ProductDefinitionRepository)
        .useValue({ find: () => ({ value: definition }) })
        .overrideProvider(CodeStructureRepository)
        .useValue({ find: () => structure }),
    );
    expect(map).toMatchObject({ map: { title: '맵' } });
  });

  /** 프로젝트의 앱에서 몇 가지를 바꿔 끼우고, 민지가 물었을 때의 답이에요. */
  async function answered(
    path: string,
    replaced: (module: TestingModuleBuilder) => TestingModuleBuilder,
  ): Promise<unknown> {
    const place = on.app.get(DirectoryService).place(on.at.slice('/projects/'.length))!;
    const project = appAt(
      place,
      on.app.get(SharedDatabase),
      on.app.get(AccountService),
      on.app.get<Mac>(Mac),
      on.app.get(FeatureSwitchService),
    );
    const module = await replaced(Test.createTestingModule({ imports: [project] })).compile();
    const other = module.createNestApplication();
    other.use((_request: Request, _response: Response, next: NextFunction) =>
      acting.run({ member: on.person }, next),
    );
    await other.init();
    const { body } = await request(other.getHttpServer()).get(path).expect(200);
    await other.close();
    return body as unknown;
  }
});

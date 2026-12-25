import { Test } from '@nestjs/testing';
import type { TestingModuleBuilder } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { appAt } from '../src/app.module.js';
import { admitted } from './seed.js';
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
import { listening, projectAt, served, signedIn } from './server.js';
import type { Served } from './server.js';

describe('서버', () => {
  let on: Served;
  let Cookie: string;
  /** 프로젝트에 이은 Mac의 열쇠예요. */
  let token: string;
  beforeEach(async () => {
    on = await served();
    Cookie = await signedIn(on, 'minji');
    token = admitted(on.app, on.person, on.macOf(on.person), 'Mac');
  });
  afterEach(() => on.close());

  const ask = (method: 'get' | 'post', path: string): request.Test =>
    request(on.server)
      [method](on.at + path)
      .set({ Cookie });

  /** 이은 Mac이 앱 저장소에서 읽은 것을 보내요. */
  const send = (part: 'definition' | 'structure', value?: object): request.Test =>
    request(on.server)
      .put(`/runner${on.at}/${part}`)
      .set({ Authorization: `Bearer ${token}` })
      .send(value);

  it('받은 것이 없으면 무엇을 기다리는지 알려요', async () => {
    const { body } = await ask('get', '/api/map').expect(200);
    expect(body.map).toBeUndefined();
    expect(body.problems).toHaveLength(2);
  });

  it('정의와 구조를 받으면 맵을 내놓아요', async () => {
    const { definition, structure } = split();
    await send('definition', definition).expect(204);
    await send('structure', structure).expect(204);
    const { body } = await ask('get', '/api/map').expect(200);
    expect(body.map.features.map((feature: { id: string }) => feature.id)).toEqual(['shoot', 'style']);
    expect(body.problems).toEqual([
      'features (style): 구성요소를 모두 끄는 플래그가 없어서 이 기능을 끌 수 없어요 (camera.dial, styles, store)',
    ]);
  });

  it('서버를 다시 띄워도 맵이 바로 나와요', async () => {
    await send('definition', split().definition).expect(204);
    await send('structure', split().structure).expect(204);
    const { body: before } = await ask('get', '/api/map').expect(200);
    const again = await prepared(on.settings);
    const read = request(again.getHttpServer()).get(`${on.at}/api/map`).set({ Cookie });
    const { body } = await read.expect(200);
    await again.close();
    expect(body.map).toBeDefined();
    expect(body).toEqual(before);
  });

  it('깨진 정의는 받아 두고 문제로 보여 줘요', async () => {
    await send('definition', { title: '맵' }).expect(204);
    await send('structure', split().structure).expect(204);
    const { body } = await ask('get', '/api/map').expect(200);
    expect(body.map).toBeUndefined();
    expect(body.problems).toContain('$.lines: 꼭 적어야 해요');
    await send('definition').expect(204);
    expect((await ask('get', '/api/map').expect(200)).body).toEqual({ problems: ['$: 객체여야 해요'] });
  });

  it('약속한 모양이 아닌 구조는 받지 않아요', async () => {
    const { body } = await send('structure', { nodes: [] }).expect(400);
    expect(body.message).toContain('$.links: 꼭 적어야 해요');
  });

  it('새로 받을 때마다 열린 화면에 알려요', async () => {
    let told = 0;
    (await projectAt(on, on.at)).get(ProductMapService).changes.subscribe(() => (told += 1));
    await send('definition', split().definition).expect(204);
    await send('structure', split().structure).expect(204);
    expect(told).toBe(2);
  });

  it('원격을 잇지 않았거나 Mac이 꺼져 있으면 플래그 상태를 모른다고 내놓아요', async () => {
    const structure = {
      ...FOUND,
      flags: [{ name: 'hello', key: 'hello', uses: [{ file: 'A.swift', line: 1 }] }],
    };
    await send('structure', structure).expect(204);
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

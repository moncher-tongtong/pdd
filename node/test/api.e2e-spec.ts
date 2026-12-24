import { tmpdir } from 'node:os';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { appAt } from '../src/app.module.js';
import { ProductMapService } from '../src/features/product-map/product-map.service.js';
import { CodeStructureRepository } from '../src/features/code-structure/interfaces/code-structure-repository.interface.js';
import { ProductDefinitionRepository } from '../src/features/product-definition/interfaces/product-definition-repository.interface.js';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { FOUND, split } from './base.js';
import { FlagSource } from '../src/features/remote-flag/interfaces/flag-source.interface.js';
import { SqliteDatabase } from '../src/infrastructure/sqlite/sqlite-database.js';
import { Place } from '../src/place.js';

/** 홈 폴더의 저장소를 건드리지 않게 메모리에만 적어요. */
const testing = (): TestingModuleBuilder =>
  Test.createTestingModule({ imports: [appAt(new Place(tmpdir(), tmpdir()))] })
    .overrideProvider(SqliteDatabase)
    .useValue(new SqliteDatabase(':memory:'));

describe('서버', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const module = await testing().compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('받은 것이 없으면 무엇을 기다리는지 알려요', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/map').expect(200);
    expect(body.map).toBeUndefined();
    expect(body.problems).toHaveLength(2);
  });

  it('정의와 구조를 받으면 맵을 내놓아요', async () => {
    const { definition, structure } = split();
    await request(app.getHttpServer()).put('/api/definition').send(definition).expect(204);
    await request(app.getHttpServer()).put('/api/structure').send(structure).expect(204);
    const { body } = await request(app.getHttpServer()).get('/api/map').expect(200);
    expect(body.map.features.map((feature: { id: string }) => feature.id)).toEqual(['shoot', 'style']);
    expect(body.problems).toEqual([
      'features (style): 구성요소를 모두 끄는 원격 플래그가 없어서 거둘 수 없어요 (camera.dial, styles, store)',
    ]);
  });

  it('깨진 정의는 받아 두고 문제로 보여 줘요', async () => {
    await request(app.getHttpServer()).put('/api/definition').send({ title: '맵' }).expect(204);
    await request(app.getHttpServer()).put('/api/structure').send(split().structure).expect(204);
    const { body } = await request(app.getHttpServer()).get('/api/map').expect(200);
    expect(body.map).toBeUndefined();
    expect(body.problems).toContain('$.lines: 꼭 적어야 해요');
  });

  it('약속한 모양이 아닌 구조는 받지 않아요', async () => {
    const { body } = await request(app.getHttpServer()).put('/api/structure').send({ nodes: [] }).expect(400);
    expect(body.message).toContain('$.links: 꼭 적어야 해요');
  });

  it('새로 받을 때마다 열린 화면에 알려요', async () => {
    let told = 0;
    app.get(ProductMapService).changes.subscribe(() => (told += 1));
    await request(app.getHttpServer()).put('/api/definition').send(split().definition).expect(204);
    await request(app.getHttpServer()).put('/api/structure').send(split().structure).expect(204);
    expect(told).toBe(2);
  });

  it('원격을 잇지 않으면 플래그 상태를 모른다고 내놓아요', async () => {
    const structure = {
      ...FOUND,
      flags: [{ name: 'hello', key: 'hello', uses: [{ file: 'A.swift', line: 1 }] }],
    };
    await request(app.getHttpServer()).put('/api/structure').send(structure).expect(204);
    const { body: flags } = await request(app.getHttpServer()).get('/api/flags').expect(200);
    expect(flags).toEqual({
      flags: [{ key: 'hello', state: 'unknown' }],
      stale: [],
      notes: ['플래그를 읽을 원격을 잇지 않았어요'],
    });
    const { body: metrics } = await request(app.getHttpServer()).get('/api/metrics').expect(200);
    expect(metrics).toEqual({ events: [], notes: ['지표를 읽을 원격을 잇지 않았어요'] });
  });

  it('잇는 원격은 바꿔 끼울 수 있어요', async () => {
    const module = await testing()
      .overrideProvider(FlagSource)
      .useValue({ read: async () => ({ hello: 'off' }) })
      .compile();
    const other = module.createNestApplication();
    await other.init();
    const structure = {
      ...FOUND,
      flags: [{ name: 'hello', key: 'hello', uses: [{ file: 'A.swift', line: 1 }] }],
    };
    await request(other.getHttpServer()).put('/api/structure').send(structure).expect(204);
    const { body } = await request(other.getHttpServer()).get('/api/flags').expect(200);
    expect(body.flags).toEqual([{ key: 'hello', state: 'off' }]);
    await other.close();
  });

  it('다른 웹사이트가 시킨 대화는 받지 않아요', async () => {
    const reply = (headers: Record<string, string>) =>
      request(app.getHttpServer()).post('/api/requests/none/chat/reply').set(headers);
    await reply({ Origin: 'https://evil.example' }).expect(403);
    await reply({ Host: 'evil.example' }).expect(401);
    await reply({ Origin: 'http://localhost:5173' }).expect(403);
    await reply({ Origin: 'http://localhost:5173', Host: 'localhost:5173' }).expect(404);
    const rewrite = request(app.getHttpServer()).post('/api/requests/none/prd');
    await rewrite.set({ Origin: 'https://evil.example' }).expect(403);
    const scan = request(app.getHttpServer()).put('/api/structure').send(split().structure);
    await scan.set({ Host: 'evil.example' }).expect(403);
  });

  it('첫 계정을 만들면 로그인한 사람만 쓰고, 스캐너는 그대로 보내요', async () => {
    const server = app.getHttpServer();
    const account = { name: '민지', email: 'minji@example.com', password: 'correct horse' };
    await request(server).post('/api/account').set({ Host: 'pdd.example' }).send(account).expect(403);
    const opened = await request(server).post('/api/account').send(account).expect(201);
    expect(opened.body).toMatchObject({ state: 'signed-in', name: '민지' });
    const [cookie] = opened.get('Set-Cookie')!;
    expect(cookie).toMatch(/^pdd_[0-9a-f]{8}=.+; Max-Age=\d+; .*HttpOnly; SameSite=Strict$/);

    const open = ['/api/session', '/api/account', '/api/definition', '/api/structure'];
    const guarded = Object.entries(describeApi(app).paths).filter(([path]) => !open.includes(path));
    for (const [path, methods] of [...guarded, ['/api/events', { get: {} }] as const])
      for (const method of Object.keys(methods) as ('get' | 'post' | 'put' | 'delete')[])
        await request(server)[method](path).expect(401);
    await request(server).put('/api/structure').send(split().structure).expect(204);
    const { body: team } = await request(server).get('/api/team').set({ Cookie: cookie }).expect(200);
    expect(team.members).toMatchObject([{ id: team.me, name: '민지', email: 'minji@example.com' }]);

    await request(server).delete('/api/session').set({ Cookie: cookie }).expect(204);
    await request(server).get('/api/team').set({ Cookie: cookie }).expect(401);
    const { body: session } = await request(server).get('/api/session').expect(200);
    expect(session).toMatchObject({ state: 'signed-out' });
  });

  it('맵의 모양을 OpenAPI로 적어요', () => {
    const { paths, components } = describeApi(app);
    expect(new Set(Object.keys(paths))).toEqual(
      new Set([
        '/api/session',
        '/api/account',
        '/api/account/password',
        '/api/team/accounts',
        '/api/team/members/{id}/invite',
        '/api/definition',
        '/api/structure',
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
        '/api/requests',
        '/api/requests/{id}',
        '/api/requests/statuses',
        '/api/requests/{id}/status',
        '/api/live',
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
        '/api/tasks',
        '/api/tasks/{id}/votes',
        '/api/requests/{id}/build',
        '/api/requests/{id}/build/steps',
        '/api/requests/{id}/build/changes',
        '/api/requests/{id}/build/merge',
        '/api/requests/{id}/deploy',
        '/api/notices',
        '/api/works',
      ]),
    );
    expect(paths['/api/map'].get!.operationId).toBe('getMap');
    const schemas = components!.schemas as Record<string, { required?: string[]; properties: object }>;
    expect(schemas.ChartedDto.required).toEqual(['problems']);
    expect(Object.keys(schemas.MapViewDto.properties)).toEqual([
      'title',
      'ranAt',
      'lines',
      'products',
      'features',
      'outside',
      'parts',
      'links',
      'bonds',
      'rules',
      'decisions',
      'flags',
      'events',
      'opened',
      'shapes',
      'roster',
    ]);
    expect(schemas.State).toEqual({ type: 'string', enum: ['fail', 'unknown', 'none', 'pass', 'screen'] });
  });

  it('맵은 메모리에 둔 정의와 구조를 읽어 계산해요', async () => {
    const { definition, structure } = split();
    const module = await testing()
      .overrideProvider(ProductDefinitionRepository)
      .useValue({ find: () => ({ value: definition }) })
      .overrideProvider(CodeStructureRepository)
      .useValue({ find: () => structure })
      .compile();
    const other = module.createNestApplication();
    await other.init();
    const { body } = await request(other.getHttpServer()).get('/api/map').expect(200);
    expect(body.map.title).toBe('맵');
    await other.close();
  });
});

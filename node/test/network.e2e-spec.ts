import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { appAt } from '../src/app.module.js';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { protect } from '../src/commands/serve.command.js';
import { SqliteDatabase } from '../src/infrastructure/sqlite/sqlite-database.js';
import { here } from '../src/place.js';

const PHONE = '192.168.0.7';
const [email, password] = ['minji@example.com', 'correct horse'];
const account = { name: '민지', email, password };

/** `address`의 기기에서 부른 것처럼 받는 서버예요. */
async function opened(address: string, name?: string): Promise<NestExpressApplication> {
  const module = await Test.createTestingModule({ imports: [appAt(here())] })
    .overrideProvider(SqliteDatabase)
    .useValue(new SqliteDatabase(':memory:'))
    .compile();
  const app = module.createNestApplication<NestExpressApplication>();
  app.use(({ socket }: Request, _response: Response, next: NextFunction) => {
    Object.defineProperty(socket, 'remoteAddress', { value: address, configurable: true });
    next();
  });
  protect(app, name);
  return app.init();
}

describe('같은 네트워크에 연 서버', () => {
  let app: NestExpressApplication;
  afterEach(() => app.close());

  it('이 컴퓨터인 척해도 로그인하지 않으면 프로젝트 이름만 보고, 계정을 만들지 못해요', async () => {
    app = await opened(PHONE);
    const server = app.getHttpServer();
    const local = { Host: 'localhost:3000' };
    const open = ['get /api/session', 'post /api/session', 'delete /api/session', 'post /api/account'];
    const calls = Object.entries(describeApi(app).paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method} ${path}`),
    );
    for (const call of [...calls, 'get /api/events'].filter((call) => !open.includes(call))) {
      const [method, path] = call.split(' ') as ['get' | 'post' | 'put' | 'delete', string];
      const { status } = await request(server)[method](path).set(local);
      expect([call, status]).toEqual([call, /definition|structure/.test(path) ? 403 : 401]);
    }
    const { body } = await request(server).get('/api/session').set(local).expect(200);
    expect(body).toEqual({ state: 'signed-out', project: 'node' });
    await request(server).post('/api/account').set(local).send(account).expect(403);
  });

  it.each(['192.168.0.5:3000', '[fe80::1]:3000', 'minji-mac.local:3000', 'minji-mac:3000'])(
    '%s 로 열어도 쿠키가 남고, 그 주소의 화면에서만 불러요',
    async (Host) => {
      app = await opened('127.0.0.1');
      const server = app.getHttpServer();
      await request(server).post('/api/account').send(account).expect(201);
      const login = request(server)
        .post('/api/session')
        .set({ Host, Origin: `http://${Host}` });
      const [cookie] = (await login.send({ email, password }).expect(201)).get('Set-Cookie')!;
      expect(cookie).not.toMatch(/Secure|Domain/);
      const add = (Origin: string) =>
        request(server).post('/api/team/roles').set({ Host, Origin, Cookie: cookie }).send({ label: '개발' });
      await add('http://evil.example').expect(403);
      await add(`http://${Host.replace('3000', '4000')}`).expect(403);
      await add(`http://${Host}`).expect(201);
    },
  );

  it('자기 도메인을 이 서버로 돌린 웹사이트는 아무것도 부르지 못하고, 띄울 때 적은 도메인은 받아요', async () => {
    app = await opened('127.0.0.1', 'pdd.example');
    const from = (Host: string) =>
      request(app.getHttpServer())
        .get('/api/session')
        .set({ Host, Origin: `http://${Host}` });
    await from('evil.example:3000').expect(403);
    await from('evil.local.example:3000').expect(403);
    await from('pdd.example').expect(200);
  });

  it('다른 웹사이트가 화면을 얹어 대신 누르게 하지 못해요', async () => {
    app = await opened('127.0.0.1');
    const { headers } = await request(app.getHttpServer()).get('/api/session').expect(200);
    expect(headers['content-security-policy']).toBe("frame-ancestors 'none'");
  });

  it('큰 글은 이 컴퓨터에서 보낸 것만 읽어요', async () => {
    const big = { title: 'x'.repeat(2 * 1024 * 1024) };
    app = await opened(PHONE);
    await request(app.getHttpServer()).put('/api/definition').send(big).expect(413);
    await app.close();
    app = await opened('127.0.0.1');
    await request(app.getHttpServer()).put('/api/definition').send(big).expect(204);
  });
});

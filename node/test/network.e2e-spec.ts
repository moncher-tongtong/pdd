import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { calls, PHONE, projectAt, served, signedIn } from './server.js';
import type { Served } from './server.js';

describe('다른 기기에서 부르는 서버', () => {
  let on: Served;
  afterEach(() => on.close());

  it('로그인하지 않으면 로그인만 할 수 있어요', async () => {
    on = await served({ address: PHONE });
    const open = ['get /api/session', 'post /api/session', 'delete /api/session'];
    const project = calls(describeApi(await projectAt(on, on.at)), on.at);
    const guarded = calls(describeApi(on.app)).filter((call) => !open.includes(call));
    for (const call of [...guarded, ...project]) {
      const [method, path] = call.split(' ') as ['get' | 'post' | 'put' | 'delete', string];
      const { status } = await request(on.server)[method](path);
      expect([call, status]).toEqual([call, 401]);
    }
    const { body } = await request(on.server).get('/api/session').expect(200);
    expect(body).toEqual({});
  });

  it('로그인해도 스캐너가 하는 일은 못 하고, 웹사이트는 그 로그인으로 부르지 못해요', async () => {
    on = await served({ address: PHONE });
    const Cookie = await signedIn(on, 'minji');
    const add = (from: { Origin?: string }) =>
      request(on.server)
        .post(`${on.at}/api/team/roles`)
        .set({ Cookie, ...from })
        .send({ label: '개발' });
    for (const Origin of ['http://evil.example', on.settings.url]) await add({ Origin }).expect(403);
    await add({}).expect(201);
    await request(on.server).put(`${on.at}/api/structure`).set({ Cookie }).send({}).expect(403);
  });

  it('자기 도메인을 이 서버로 돌린 웹사이트는 아무것도 부르지 못해요', async () => {
    on = await served({ url: 'https://pdd.example' });
    const from = (Host: string) => request(on.server).get('/api/session').set({ Host });
    for (const host of ['evil.example', 'evil.pdd.example', 'localhost:3000', '127.0.0.1:3000'])
      await from(host).expect(403);
    for (const host of ['pdd.example', 'pdd.example:3000']) await from(host).expect(200);
  });

  it('큰 글은 이 컴퓨터에서 보낸 것만 읽어요', async () => {
    const big = { title: 'x'.repeat(2 * 1024 * 1024) };
    on = await served({ address: PHONE });
    await request(on.server).put(`${on.at}/api/definition`).send(big).expect(413);
    await on.close();
    on = await served();
    await request(on.server).put(`${on.at}/api/definition`).send(big).expect(204);
  });
});

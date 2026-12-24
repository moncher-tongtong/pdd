import { Logger } from '@nestjs/common';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { SharedDatabase } from '../src/infrastructure/sqlite/shared-database.js';
import { calls, projectAt, served, signedIn } from './server.js';
import type { Served } from './server.js';

describe('서버를 부르는 곳', () => {
  let on: Served;
  afterEach(() => on.close());

  it('로그인하지 않으면 로그인만 할 수 있어요', async () => {
    on = await served();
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

  it('웹사이트는 그 브라우저에 남은 로그인으로 부르지 못해요', async () => {
    on = await served();
    const Cookie = await signedIn(on, 'minji');
    const add = (from: { Origin?: string }) =>
      request(on.server)
        .post(`${on.at}/api/team/roles`)
        .set({ Cookie, ...from })
        .send({ label: '개발' });
    for (const Origin of ['http://evil.example', on.settings.url]) await add({ Origin }).expect(403);
    await add({}).expect(201);
  });

  it('자기 도메인을 이 서버로 돌린 웹사이트는 아무것도 부르지 못해요', async () => {
    on = await served({ url: 'https://pdd.example' });
    const from = (Host: string) => request(on.server).get('/api/session').set({ Host });
    for (const host of ['evil.example', 'evil.pdd.example', 'localhost:3000', '127.0.0.1:3000'])
      await from(host).expect(403);
    for (const host of ['pdd.example', 'pdd.example:3000']) await from(host).expect(200);
  });

  it('서버를 살피는 쪽에는 IP로 불러도 데이터베이스를 열어 뒀는지 답해요', async () => {
    on = await served({ url: 'https://pdd.example' });
    const health = () => request(on.server).get('/healthz').set({ Host: '10.0.0.7:3000' });
    await health().expect(200);
    const quiet = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    on.app.get(SharedDatabase).close();
    await health().expect(500);
    quiet.mockRestore();
  });
});

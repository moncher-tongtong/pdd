import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { calls, PHONE, projectAt, served } from './server.js';
import type { Served } from './server.js';

const [email, password] = ['minji@example.com', 'correct horse'];
const account = { name: '민지', email, password };

describe('같은 네트워크에 연 서버', () => {
  let on: Served;
  afterEach(() => on.close());

  it('이 컴퓨터인 척해도 로그인하지 않으면 컴퓨터 이름만 보고, 계정을 만들지 못해요', async () => {
    on = await served({ address: PHONE });
    const local = { Host: 'localhost:3000' };
    const open = ['get /api/session', 'post /api/session', 'delete /api/session', 'post /api/account'];
    const project = calls(describeApi(await projectAt(on, on.at)), on.at);
    const guarded = calls(describeApi(on.app)).filter((call) => !open.includes(call));
    for (const call of [...guarded, ...project]) {
      const [method, path] = call.split(' ') as ['get' | 'post' | 'put' | 'delete', string];
      const { status } = await request(on.server)[method](path).set(local);
      expect([call, status]).toEqual([call, 401]);
    }
    const { body } = await request(on.server).get('/api/session').set(local).expect(200);
    expect(body).toEqual({ state: 'signed-out', server: expect.any(String) });
    expect(JSON.stringify(body)).not.toContain('Shop');
    await request(on.server).post('/api/account').set(local).send(account).expect(403);
  });

  it.each(['192.168.0.5:3000', '[fe80::1]:3000', 'minji-mac.local:3000', 'minji-mac:3000'])(
    '%s 로 붙어도 로그인이 남고, 웹사이트는 그 쿠키로 부르지 못해요',
    async (Host) => {
      on = await served();
      const { server } = on;
      await request(server).post('/api/account').send(account).expect(201);
      const login = request(server).post('/api/session').set({ Host });
      const [cookie] = (await login.send({ email, password }).expect(201)).get('Set-Cookie')!;
      expect(cookie).not.toMatch(/Secure|Domain/);
      const add = (from: { Origin?: string }) =>
        request(server)
          .post(`${on.at}/api/team/roles`)
          .set({ Host, Cookie: cookie, ...from })
          .send({ label: '개발' });
      await add({ Origin: 'http://evil.example' }).expect(403);
      await add({ Origin: `http://${Host}` }).expect(403);
      await add({}).expect(201);
      const scan = request(server).put(`${on.at}/api/structure`).set({ Host, Cookie: cookie });
      await scan.send({}).expect(403);
    },
  );

  it('자기 도메인을 이 서버로 돌린 웹사이트는 아무것도 부르지 못하고, 띄울 때 적은 도메인은 받아요', async () => {
    on = await served({ name: 'pdd.example' });
    const from = (Host: string) => request(on.server).get('/api/session').set({ Host });
    await from('evil.example:3000').expect(403);
    await from('evil.local.example:3000').expect(403);
    await from('pdd.example').expect(200);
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

import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { MiseCodeScanner } from '../src/infrastructure/workspace/mise-code-scanner.js';
import { ProjectApps } from '../src/project-apps.js';
import { split } from './base.js';
import { calls, projectAt, served } from './server.js';
import type { Served } from './server.js';

const owner = { name: '민지', email: 'minji@example.com', password: 'correct horse' };
const guest = { name: '지민', email: 'jimin@example.com', password: 'battery staple' };

let on: Served;
beforeEach(async () => {
  on = await served();
});
afterEach(() => on.close());

type Method = 'get' | 'post' | 'put' | 'delete';

async function opened(form: object): Promise<string> {
  const response = await request(on.server).post('/api/account').send(form).expect(201);
  return response.get('Set-Cookie')![0];
}

/** 주인이 `at`의 프로젝트에 사람을 더하고 그 사람이 받을 코드를 만들어요. */
async function invited(at: string, Cookie: string): Promise<string> {
  const add = request(on.server).post(`${at}/api/team/members`).set({ Cookie });
  const { body } = await add.send({ name: '지민', roles: [] }).expect(201);
  const { id } = (body as { members: { id: string }[] }).members.at(-1)!;
  const invite = request(on.server).post(`${at}/api/team/members/${id}/invite`).set({ Cookie });
  return ((await invite.expect(201)).body as { code: string }).code;
}

/** 이 컴퓨터의 스캐너가 부르는 것을 뺀 나머지예요. */
const byPeople = (calls: string[]): string[] => calls.filter((call) => !/definition|structure/.test(call));

describe('프로젝트를 여럿 맡은 서버', () => {
  it('첫 계정을 만들면 로그인한 사람만 쓰고, 스캐너는 그대로 보내요', async () => {
    await request(on.server).post('/api/account').set({ Host: 'pdd.example' }).send(owner).expect(403);
    const Cookie = await opened(owner);
    expect(Cookie).toMatch(/^pdd_[0-9a-f]{8}=.+; Max-Age=\d+; .*HttpOnly; SameSite=Strict$/);

    const project = calls(describeApi(await projectAt(on, on.at)), on.at);
    for (const call of byPeople(project)) {
      const [method, path] = call.split(' ') as [Method, string];
      const { status } = await request(on.server)[method](path);
      expect([call, status]).toEqual([call, 401]);
    }
    await request(on.server).put(`${on.at}/api/structure`).send(split().structure).expect(204);
    await request(on.server).put('/api/structure').send(split().structure).expect(404);
    const { body: team } = await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(200);
    expect(team.members).toMatchObject([{ id: team.me, name: '민지', email: owner.email }]);

    await request(on.server).delete('/api/session').set({ Cookie }).expect(204);
    await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(401);
  });

  it('한 계정으로 들어간 프로젝트만 보고, 나머지는 있는지도 몰라요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const Cookie = await opened({ ...guest, invite: await invited(on.at, Owner) });
    const mine = await request(on.server).get('/api/directory').set({ Cookie }).expect(200);
    expect(mine.body.projects).toMatchObject([{ name: 'Shop' }]);
    await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(200);

    for (const call of byPeople(calls(describeApi(await projectAt(on, cafe))))) {
      const [method, path] = call.split(' ') as [Method, string];
      const [hidden, none] = await Promise.all(
        [cafe, '/projects/none'].map((at) =>
          request(on.server)
            [method](at + path)
            .set({ Cookie }),
        ),
      );
      expect([call, hidden.status, hidden.text]).toEqual([call, 404, none.text]);
    }

    const code = await invited(cafe, Owner);
    await request(on.server).post('/api/invites/accept').set({ Cookie }).send({ code }).expect(204);
    const { body } = await request(on.server).get(`${cafe}/api/team`).set({ Cookie }).expect(200);
    expect(body.members).toMatchObject([{ name: '민지' }, { name: '지민', email: guest.email }]);
  });

  it('스캐너는 들어온 사람이 처음 부를 때 한 번만 띄워요', async () => {
    const watch = vi.spyOn(MiseCodeScanner.prototype, 'watch').mockReturnValue(new Promise(() => {}));
    on.app.get(ProjectApps).url = 'http://127.0.0.1:3000';
    const Cookie = await opened(owner);
    await request(on.server).get('/api/directory').set({ Cookie }).expect(200);
    await request(on.server).get(`${on.at}/api/map`).expect(401);
    expect(watch).not.toHaveBeenCalled();
    for (const path of ['map', 'team'])
      await request(on.server).get(`${on.at}/api/${path}`).set({ Cookie }).expect(200);
    expect(watch).toHaveBeenCalledExactlyOnceWith(`http://127.0.0.1:3000${on.at}`, expect.anything());
    watch.mockRestore();
  });

  it('바뀐 것을 이어서 알리던 화면이 있어도 바로 꺼져요', async () => {
    await once(on.server.listen(0, '127.0.0.1'), 'listening');
    const { port } = on.server.address() as AddressInfo;
    const live = await fetch(`http://127.0.0.1:${port}${on.at}/api/live`);
    const { closed } = live.body!.getReader();
    await Promise.all([expect(closed).rejects.toThrow(), on.app.close()]);
    on.server.close();
  });
});

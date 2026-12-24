import { once } from 'node:events';
import { mkdirSync, realpathSync, renameSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { MiseCodeScanner } from '../src/infrastructure/workspace/mise-code-scanner.js';
import { Place, Root } from '../src/place.js';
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

async function listening(): Promise<string> {
  await once(on.server.listen(0, '127.0.0.1'), 'listening');
  return `http://127.0.0.1:${(on.server.address() as AddressInfo).port}`;
}

/** 이어서 알려 온 것을 하나씩 읽어요. */
async function* told({ body }: Response): AsyncGenerator<unknown, void> {
  let rest = '';
  for await (const chunk of body!.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop()!;
    for (const line of lines) if (line.startsWith('data: {')) yield JSON.parse(line.slice('data: '.length));
  }
}

type Method = 'get' | 'post' | 'put' | 'delete';

async function opened(form: object): Promise<string> {
  const response = await request(on.server).post('/api/account').send(form).expect(201);
  return response.get('Set-Cookie')![0];
}

/** 주인이 `at`의 프로젝트에 사람을 더하고 그 사람이 받을 코드를 만들어요. */
async function invited(at: string, Cookie: string): Promise<string> {
  const add = request(on.server).post(`${at}/api/team/members`).set({ Cookie });
  const { body } = await add.send({ name: '지민', roles: [], manages: false }).expect(201);
  const { id } = body as { id: string };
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
    expect(mine.body.workspaces).toMatchObject([{ projects: [{ name: 'Shop' }] }]);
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
    const accept = request(on.server).post('/api/invites/accept').set({ Cookie });
    const accepted = await accept.send({ code }).expect(200);
    expect(accepted.body).toEqual({ project: cafe.slice('/projects/'.length) });
    const { body } = await request(on.server).get(`${cafe}/api/team`).set({ Cookie }).expect(200);
    expect(body.members).toMatchObject([{ name: '민지' }, { name: '지민', email: guest.email }]);
  });

  it('열린 프로젝트는 워크스페이스의 구성원에게 들어가야 볼 수 있다고 답하고, 들어가면 보여 줘요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const [workspace] = (await request(on.server).get('/api/directory').set({ Cookie: Owner })).body
      .workspaces;
    const people = `/api/workspaces/${workspace.id}/people`;
    const { body } = await request(on.server).post(people).set({ Cookie: Owner }).send({ name: '지민' });
    const invite = request(on.server).post(`${people}/${body.id}/invite`).set({ Cookie: Owner });
    const Cookie = await opened({ ...guest, invite: (await invite.expect(201)).body.code });

    const project = `/api${cafe}`;
    await request(on.server).post(`${project}/join`).set({ Cookie }).expect(404);
    const form = { name: 'Cafe', private: false };
    await request(on.server).put(project).set({ Cookie }).send(form).expect(404);
    await request(on.server).put(project).set({ Cookie: Owner }).send(form).expect(200);
    await request(on.server).get(`${cafe}/api/team`).set({ Cookie }).expect(403);
    await request(on.server).post(`${project}/join`).set({ Cookie }).expect(201);
    await request(on.server).get(`${cafe}/api/team`).set({ Cookie }).expect(200);
    await request(on.server).put(project).set({ Cookie }).send(form).expect(403);
    await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(404);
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

  it('서버를 띄운 사람만 앱을 맡기고, 끄면 멈출 일이 몇인지 물어요', async () => {
    const Authorization = `Bearer ${on.app.get(Root).key}`;
    const add = () => request(on.server).post('/api/projects').send({ folder: on.folder });
    await add().expect(401);
    await add()
      .set({ Cookie: await opened(owner) })
      .expect(401);
    const { body } = await add().set({ Authorization }).expect(201);
    expect(body).toEqual({ id: on.at.slice('/projects/'.length), name: 'Shop', private: true });
    const works = await request(on.server).get('/api/server/works').set({ Authorization }).expect(200);
    expect(works.body).toEqual({ count: 0 });
  });

  it('들어간 프로젝트에서 바뀐 것만 알리고, 팀에서 빠지면 그 프로젝트의 줄기를 끊어요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const Cookie = await opened({ ...guest, invite: await invited(on.at, Owner) });
    const url = await listening();
    const [all, shop] = await Promise.all(
      ['', on.at].map(async (at) => told(await fetch(`${url}${at}/api/live`, { headers: { Cookie } }))),
    );
    for (const at of [cafe, on.at])
      await request(url).put(`${at}/api/structure`).send(split().structure).expect(204);
    const id = on.at.slice('/projects/'.length);
    await expect(all.next()).resolves.toEqual({ value: { project: id, topic: 'map' }, done: false });
    await expect(shop.next()).resolves.toEqual({ value: { topic: 'map' }, done: false });

    const { body } = await request(url).get(`${on.at}/api/team`).set({ Cookie: Owner }).expect(200);
    const { id: member } = (body as { members: { id: string }[] }).members.at(-1)!;
    await request(url).delete(`${on.at}/api/team/members/${member}`).set({ Cookie: Owner }).expect(200);
    await expect(shop.next()).resolves.toMatchObject({ done: true });
    await expect(all.next()).resolves.toEqual({ value: { topic: 'directory' }, done: false });
  });

  it('다른 프로젝트를 모두에게 열면, 새 사람을 손님으로 둘지 고를 수 있게 됐다고 알려요', async () => {
    const [cafe, Cookie] = [on.register('Cafe'), await opened(owner)];
    const url = await listening();
    const shop = told(await fetch(`${url}${on.at}/api/live`, { headers: { Cookie } }));
    const newcomer = async (): Promise<string> =>
      (await request(url).get(`${on.at}/api/team/people`).set({ Cookie }).expect(200)).body.newcomer;
    expect(await newcomer()).toBe('member');
    const form = { name: 'Cafe', private: false };
    await request(url).put(`/api${cafe}`).set({ Cookie }).send(form).expect(200);
    await expect(shop.next()).resolves.toEqual({ value: { topic: 'team' }, done: false });
    expect(await newcomer()).toBe('choice');
  });

  it('앱 저장소를 옮기고 다시 맡기면 서버를 끄지 않아도 옮긴 자리에서 일해요', async () => {
    const before = await projectAt(on, on.at);
    const moved = join(dirname(on.folder), 'moved', 'Shop');
    mkdirSync(dirname(moved));
    renameSync(on.folder, moved);
    on.app.get(DirectoryService).register(moved);
    const after = await projectAt(on, on.at);
    expect(after).not.toBe(before);
    expect(after.get(Place).folder).toBe(realpathSync(moved));
    await request(on.server).get(`${on.at}/api/team`).expect(200);
  });

  it('바뀐 것을 이어서 알리던 화면이 있어도 바로 꺼져요', async () => {
    const live = await fetch(`${await listening()}${on.at}/api/live`);
    const { closed } = live.body!.getReader();
    await Promise.all([expect(closed).rejects.toThrow(), on.app.close()]);
  });
});

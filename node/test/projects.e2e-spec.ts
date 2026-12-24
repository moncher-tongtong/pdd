import { once } from 'node:events';
import { mkdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { prepared } from '../src/commands/serve.command.js';
import { AgentService } from '../src/features/agent/agent.service.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { DirectoryRepository } from '../src/features/directory/interfaces/directory-repository.interface.js';
import type { DirectoryResponse } from '../src/features/directory/interfaces/directory-response.interface.js';
import { FeatureRequestService } from '../src/features/feature-request/feature-request.service.js';
import type { OverviewNoticesResponse } from '../src/features/overview/interfaces/overview-response.interface.js';
import { RequestBuildService } from '../src/features/request-build/request-build.service.js';
import { TOPIC_MILLISECONDS } from '../src/features/live/constants/live.constant.js';
import { RequestChatRepository } from '../src/features/request-chat/interfaces/request-chat-repository.interface.js';
import type { Prd } from '../src/features/request-prd/entities/request-prd.entity.js';
import { RequestPrdRepository } from '../src/features/request-prd/interfaces/request-prd-repository.interface.js';
import { TaskRepository } from '../src/features/task/interfaces/task-repository.interface.js';
import { MiseCodeScanner } from '../src/infrastructure/workspace/mise-code-scanner.js';
import { Place, Root } from '../src/place.js';
import { ProjectApps } from '../src/project-apps.js';
import { choosing, split } from './base.js';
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

/** 초대하면서 바뀐 것처럼 앞서 한 일의 소식이 늦게 올 수 있어서, 기다리는 주제가 나올 때까지 읽어요. */
async function until(live: AsyncGenerator<unknown, void>, topic: string): Promise<unknown> {
  for (;;) {
    const { value } = await live.next();
    if ((value as { topic: string }).topic === topic) return value;
  }
}

type Method = 'get' | 'post' | 'put' | 'delete';

async function opened(form: object): Promise<string> {
  const response = await request(on.server).post('/api/account').send(form).expect(201);
  return response.get('Set-Cookie')![0];
}

/** 주인이 `at`의 프로젝트에 사람을 더하고 그 사람이 받을 코드를 만들어요. `guest`면 그 프로젝트만 보게 해요. */
async function invited(at: string, Cookie: string, guest = false): Promise<string> {
  const add = request(on.server).post(`${at}/api/team/members`).set({ Cookie });
  const { body } = await add.send({ name: '지민', roles: [], manages: false, guest }).expect(201);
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

  it('조직의 모든 길은 서버를 띄운 사람이 아니면 없는 조직과 똑같이 답해요', async () => {
    const Owner = await opened(owner);
    const Cookie = await opened({ ...guest, invite: await invited(on.at, Owner) });
    const [{ id }] = on.app.get<DirectoryRepository>(DirectoryRepository).organizations();
    const organization = calls(describeApi(on.app)).filter((call) => call.includes('/api/organizations/'));
    expect(organization).toHaveLength(4);
    for (const call of organization) {
      const [method, path] = call.split(' ') as [Method, string];
      const [hidden, none] = await Promise.all(
        [id, 'none'].map((id) => request(on.server)[method](path.replace('{id}', id)).set({ Cookie })),
      );
      expect([call, hidden.status, hidden.text]).toEqual([call, 404, none.text]);
    }
    await request(on.server).get(`/api/organizations/${id}`).set({ Cookie: Owner }).expect(200);
  });

  it('스캐너는 들어온 사람이 처음 부를 때 한 번만 띄워요', async () => {
    const watch = vi.spyOn(MiseCodeScanner.prototype, 'watch').mockReturnValue(new Promise(() => {}));
    on.app.get(ProjectApps).url = 'http://127.0.0.1:3000';
    const Cookie = await opened(owner);
    const { body } = await request(on.server).get('/api/directory').set({ Cookie }).expect(200);
    const workspace = `/api/workspaces/${body.workspaces[0].id}`;
    for (const path of [`${workspace}/tasks`, `${workspace}/works`, '/api/notices'])
      await request(on.server).get(path).set({ Cookie }).expect(200);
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
    expect(body).toEqual({
      id: on.at.slice('/projects/'.length),
      name: 'Shop',
      private: true,
      archivable: true,
      destinations: [],
      muted: false,
    });
    const works = await request(on.server).get('/api/server/works').set({ Authorization }).expect(200);
    expect(works.body).toEqual({ count: 0 });
  });

  it('들어간 프로젝트에서 바뀐 것만 알리고, 팀에서 빠지면 목록이 바뀐 것만 알려요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const Cookie = await opened({ ...guest, invite: await invited(on.at, Owner) });
    const url = await listening();
    const live = told(await fetch(`${url}/api/live`, { headers: { Cookie } }));
    for (const at of [cafe, on.at])
      await request(url).put(`${at}/api/structure`).send(split().structure).expect(204);
    const id = on.at.slice('/projects/'.length);
    expect(await until(live, 'map')).toEqual({ project: id, topic: 'map' });

    const { body } = await request(url).get(`${on.at}/api/team`).set({ Cookie: Owner }).expect(200);
    const { id: member } = (body as { members: { id: string }[] }).members.at(-1)!;
    await request(url).delete(`${on.at}/api/team/members/${member}`).set({ Cookie: Owner }).expect(200);
    await expect(live.next()).resolves.toEqual({ value: { topic: 'directory' }, done: false });
  });

  it('다른 프로젝트를 모두에게 열면, 새 사람을 손님으로 둘지 고를 수 있게 됐다고 알려요', async () => {
    const [cafe, Cookie] = [on.register('Cafe'), await opened(owner)];
    const url = await listening();
    const live = told(await fetch(`${url}/api/live`, { headers: { Cookie } }));
    const newcomer = async (): Promise<string> =>
      (await request(url).get(`${on.at}/api/team/people`).set({ Cookie }).expect(200)).body.newcomer;
    expect(await newcomer()).toBe('member');
    const form = { name: 'Cafe', private: false };
    await request(url).put(`/api${cafe}`).set({ Cookie }).send(form).expect(200);
    expect(await until(live, 'team')).toMatchObject({ topic: 'team' });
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
    const Cookie = await opened(owner);
    await on.app.listen(0, '127.0.0.1');
    const live = await fetch(`${await on.app.getUrl()}/api/live`, { headers: { Cookie } });
    const { closed } = live.body!.getReader();
    await Promise.all([expect(closed).rejects.toThrow(), on.app.close()]);
  });
});

describe('여러 프로젝트에서 모은 것', () => {
  const PRD: Prd = {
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

  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => void vi.useRealTimers());

  /** 어느 프로젝트든 같은 id의 요청을 열고, 지금 때에 그 PRD의 확정을 올려요. */
  async function raised(at: string, participants: string[], id = 'share'): Promise<void> {
    const app = await projectAt(on, at);
    const request = {
      id,
      label: '공유',
      idea: '보내고 싶어요.',
      author: 'owner',
      participants,
      direct: false,
    };
    app.get(FeatureRequestService).open(request);
    const prds = app.get<RequestPrdRepository>(RequestPrdRepository);
    prds.add(id, PRD);
    app.get<TaskRepository>(TaskRepository).save({
      id,
      kind: 'prd',
      requestId: id,
      prdVersion: prds.latest(id)!.version,
      createdAt: Date.now() / 1000,
      state: 'waiting',
      votes: [],
    });
  }

  /** 에이전트가 그 요청의 대화에 답해요. */
  async function answered(at: string, id = 'share'): Promise<void> {
    const chats = (await projectAt(on, at)).get<RequestChatRepository>(RequestChatRepository);
    chats.add(id, { author: 'agent', text: '누구에게 보내요?' });
  }

  const ask = (path: string, Cookie: string) => request(on.server).get(path).set({ Cookie });

  /** Shop의 손님으로 들어온 사람이에요. */
  async function entered(Owner: string): Promise<{ Cookie: string; me: string; workspace: string }> {
    const Cookie = await opened({ ...guest, invite: await invited(on.at, Owner, true) });
    const { body: team } = await ask(`${on.at}/api/team`, Cookie).expect(200);
    const { body } = await ask('/api/directory', Cookie).expect(200);
    return { Cookie, me: team.me, workspace: body.workspaces[0].id };
  }

  async function joins(at: string, Cookie: string, Owner: string): Promise<void> {
    const code = await invited(at, Owner, true);
    await request(on.server).post('/api/invites/accept').set({ Cookie }).send({ code }).expect(200);
  }

  it('들어간 프로젝트의 결정만 부른 사람의 눈으로 섞어 내놓고, 남의 워크스페이스는 없는 것과 똑같이 답해요', async () => {
    const [cafe, hidden, lab, Owner] = [
      on.register('Cafe'),
      on.register('Hidden'),
      on.register('Lab'),
      await opened(owner),
    ];
    const { Cookie, me, workspace } = await entered(Owner);
    await joins(cafe, Cookie, Owner);
    const directory = on.app.get<DirectoryRepository>(DirectoryRepository);
    const [{ organization }] = directory.workspaces();
    directory.keepWorkspace({ id: 'other', organization, members: [{ id: 'owner', manages: true }] });
    const moved = directory.projects().find(({ name }) => name === 'Lab')!;
    directory.keepProject({ ...moved, workspace: 'other' });

    for (const at of [cafe, on.at, hidden, lab]) {
      vi.setSystemTime(Date.now() + 1000);
      await raised(at, ['owner', me]);
    }
    await raised(on.at, ['owner'], 'print');
    const told = async (Cookie: string): Promise<string[][]> => {
      const { body } = await ask(`/api/workspaces/${workspace}/tasks`, Cookie).expect(200);
      return [body.mine, body.others].map((tasks: { id: string; project: { name: string } }[]) =>
        tasks.map(({ id, project }) => `${project.name} ${id}`),
      );
    };
    expect(await told(Cookie)).toEqual([['Cafe share', 'Shop share'], ['Shop print']]);
    expect(await told(Owner)).toEqual([['Cafe share', 'Shop share', 'Hidden share', 'Shop print'], []]);

    for (const kind of ['tasks', 'works']) {
      const [closed, none] = await Promise.all(
        ['other', 'none'].map((id) => ask(`/api/workspaces/${id}/${kind}`, Cookie)),
      );
      expect([closed.status, closed.text]).toEqual([404, none.text]);
      await ask(`/api/workspaces/other/${kind}`, Owner).expect(200);
    }
  });

  it('알림은 새것만 한 번 오고, 새로 들어간 프로젝트와 다시 켠 알림의 옛것은 오지 않아요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const { Cookie, me, workspace } = await entered(Owner);
    let after = '';
    /** 앞서 물은 뒤로 생긴 알림과 결정할 일의 수예요. */
    const told = async (): Promise<[string[], number]> => {
      vi.setSystemTime(Date.now() + 1000);
      const { body } = await ask(`/api/notices${after}`, Cookie).expect(200);
      after = `?after=${body.cursor}`;
      const { notices, workspaces } = body as OverviewNoticesResponse;
      expect(workspaces.map(({ id }) => id)).toEqual([workspace]);
      return [notices.map(({ kind, project }) => `${project.name} ${kind}`), workspaces[0].waiting];
    };
    /** 바꾼 뒤에 목록이 알려 주는 것이에요. */
    const mute = async (muted: boolean): Promise<boolean[]> => {
      await request(on.server).put(`${on.at}/api/mute`).set({ Cookie }).send({ muted }).expect(204);
      const { workspaces } = (await ask('/api/directory', Cookie).expect(200)).body as DirectoryResponse;
      return workspaces.flatMap(({ projects }) => projects.map((project) => project.muted));
    };

    await raised(on.at, [me], 'before');
    expect(await told()).toEqual([[], 1]);

    await raised(on.at, [me]);
    await raised(on.at, ['owner'], 'print');
    await raised(cafe, [me]);
    vi.setSystemTime(Date.now() + 1);
    for (const id of ['share', 'print']) await answered(on.at, id);
    await answered(cafe);
    expect(await told()).toEqual([['Shop task', 'Shop answered'], 2]);
    expect(await told()).toEqual([[], 2]);

    await raised(cafe, [me], 'print');
    vi.setSystemTime(Date.now() + 1);
    await joins(cafe, Cookie, Owner);
    expect(await told()).toEqual([[], 4]);
    await answered(cafe);
    expect(await told()).toEqual([['Cafe answered'], 4]);

    expect(await mute(true)).toEqual([true, false]);
    await answered(on.at);
    expect(await told()).toEqual([[], 4]);
    await answered(on.at);
    vi.setSystemTime(Date.now() + 1);
    expect(await mute(false)).toEqual([false, false]);
    expect(await told()).toEqual([[], 4]);
    await answered(on.at);
    expect(await told()).toEqual([['Shop answered'], 4]);

    for (const wrong of ['', 'yesterday', 'Infinity'])
      await ask(`/api/notices?after=${wrong}`, Cookie).expect(400);
  });

  it('확정했지만 만들지 않고 쉬던 요청은 서버를 다시 띄우면 아무도 열지 않아도 결정할 일과 알림으로 와요', async () => {
    const Cookie = await opened(owner);
    await raised(on.at, ['owner']);
    const tasks = (await projectAt(on, on.at)).get<TaskRepository>(TaskRepository);
    tasks.save({ ...tasks.findAll()[0], state: 'approved' });
    await on.app.get(ProjectApps).close(on.at.slice('/projects/'.length));

    const { body: notices } = await ask('/api/notices', Cookie).expect(200);
    expect(notices.workspaces).toMatchObject([{ waiting: 1 }]);
    const { body } = await ask(`/api/workspaces/${notices.workspaces[0].id}/tasks`, Cookie).expect(200);
    expect(body.mine).toMatchObject([
      { kind: 'build', topic: '멈춘 구현', reason: '차례를 기다리다 멈춰서 아직 만들지 않았어요.' },
    ]);
    vi.setSystemTime(Date.now() + 1000);
    const { body: next } = await ask(`/api/notices?after=${notices.cursor}`, Cookie).expect(200);
    expect(next.notices).toMatchObject([{ kind: 'task', body: '결정할 일이 올라왔어요.' }]);
  });

  it('한 프로젝트의 데이터가 깨지거나 폴더가 사라져도 나머지를 내놓고, 읽지 못한 것은 알려서 보관하게 해요', async () => {
    const quiet = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const [cafe, gone, Cookie] = [on.register('Cafe'), on.register('Gone'), await opened(owner)];
    const { data } = on.app.get(DirectoryService).place(cafe.slice('/projects/'.length))!;
    mkdirSync(data, { recursive: true });
    writeFileSync(join(data, 'pdd.db'), '데이터베이스가 아니에요.'.repeat(100));
    rmSync(join(dirname(on.folder), 'Gone'), { recursive: true });
    for (const at of [on.at, gone]) await raised(at, ['owner']);

    const problem = '읽지 못한 프로젝트가 있어요: Cafe';
    const { body: notices } = await ask('/api/notices', Cookie).expect(200);
    expect(notices).toMatchObject({ workspaces: [{ waiting: 2 }], problem });
    const workspace = `/api/workspaces/${notices.workspaces[0].id}`;
    const { body: tasks } = await ask(`${workspace}/tasks`, Cookie).expect(200);
    expect(tasks).toMatchObject({
      mine: [{ project: { name: 'Shop' } }, { project: { name: 'Gone' } }],
      problem,
    });
    await ask(`${workspace}/works`, Cookie).expect(200);
    const Authorization = `Bearer ${on.app.get(Root).key}`;
    await request(on.server).get('/api/server/works').set({ Authorization }).expect(200);

    await change('archive', Cookie, cafe).expect(204);
    const { body: left } = await ask('/api/notices', Cookie).expect(200);
    expect([left.workspaces[0].waiting, left.problem]).toEqual([2, undefined]);
    quiet.mockRestore();
  });

  const say = (at: string, Cookie: string) =>
    request(on.server)
      .post(`${at}/api/requests/share/chat/messages`)
      .set({ Cookie })
      .send({ text: '링크로 보내요.' });

  /** 답을 마치지 않는 에이전트에게 그 요청의 답을 시켜요. */
  async function replying(at: string, Cookie: string): Promise<void> {
    const chat = { reply: () => new Promise<never>(() => {}) };
    const agents = choosing(() => ({ id: 'claude', chat }));
    vi.spyOn((await projectAt(on, at)).get(AgentService), 'chosen').mockImplementation(() => agents.chosen());
    await say(at, Cookie).expect(201);
  }

  const change = (action: string, Cookie: string, at = on.at) =>
    request(on.server).post(`/api${at}/${action}`).set({ Cookie });

  it('하고 있는 일이 있으면 보관하지 않고, 보관하면 그 프로젝트만 닫아요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const { Cookie, me, workspace } = await entered(Owner);
    for (const at of [on.at, cafe]) await raised(at, ['owner', me]);
    await replying(on.at, Owner);
    await change('archive', Cookie).expect(403);
    const { body: refused } = await change('archive', Owner).expect(409);
    expect(refused.message).toBe('하고 있는 일을 마치거나 취소한 뒤에 보관해요. 공유(AI가 답하는 중)');
    const cancel = request(on.server).delete(`${on.at}/api/requests/share/chat/reply`);
    await cancel.set({ Cookie: Owner }).expect(200);

    const app = await projectAt(on, on.at);
    const url = await listening();
    const live = told(await fetch(`${url}/api/live`, { headers: { Cookie: Owner } }));
    await change('archive', Owner).expect(204);
    expect(() => app.get(FeatureRequestService).list()).toThrow('닫은 데이터베이스예요');

    await request(on.server).put(`${cafe}/api/structure`).send(split().structure).expect(204);
    const id = cafe.slice('/projects/'.length);
    expect(await until(live, 'map')).toEqual({ project: id, topic: 'map' });
    const { body: session } = await ask('/api/session', Cookie).expect(200);
    expect(session.member).toBe(me);
    const { body: tasks } = await ask(`/api/workspaces/${workspace}/tasks`, Owner).expect(200);
    expect(tasks.mine).toMatchObject([{ project: { name: 'Cafe' } }]);
    const { body: notices } = await ask('/api/notices', Cookie).expect(200);
    expect(notices).toMatchObject({ workspaces: [] });
  });

  it('들어가지 않은 관리자가 보관하면 무엇의 일이 돌고 있는지는 알리지 않아요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const { Cookie, me, workspace } = await entered(Owner);
    const seat = request(on.server).put(`/api/workspaces/${workspace}/people/${me}`).set({ Cookie: Owner });
    await seat.send({ manages: true }).expect(200);
    await raised(cafe, ['owner']);
    await replying(cafe, Owner);
    const { body } = await change('archive', Cookie, cafe).expect(409);
    expect(body.message).toBe('하고 있는 일을 마치거나 취소한 뒤에 보관해요. AI가 답하는 중');
  });

  it('지우던 것을 마친 뒤에 보관해서, 되살리면 반쯤 지운 것이 없어요', async () => {
    const Owner = await opened(owner);
    await raised(on.at, ['owner']);
    const discard = vi.spyOn((await projectAt(on, on.at)).get(RequestBuildService), 'discard');
    discard.mockImplementation(() => setTimeout(100));
    const remove = request(on.server).delete(`${on.at}/api/requests/share`).set({ Cookie: Owner });
    const removing = remove.then(({ status }) => status);
    await vi.waitFor(() => expect(discard).toHaveBeenCalled());
    await change('archive', Owner).expect(204);
    expect(await removing).toBe(204);
    await change('restore', Owner).expect(201);
    expect((await projectAt(on, on.at)).get(FeatureRequestService).list()).toEqual([]);
  });

  it('프로젝트의 앱이 뜨는 사이에 말과 보관이 함께 오면 먼저 온 것만 받아요', async () => {
    const Owner = await opened(owner);
    await raised(on.at, ['owner']);
    await change('archive', Owner).expect(204);
    const reply = vi.fn(() => new Promise<never>(() => {}));
    const agents = choosing(() => ({ id: 'claude', chat: { reply } }));
    const chosen = vi.spyOn(AgentService.prototype, 'chosen').mockImplementation(() => agents.chosen());
    const create = NestFactory.create.bind(NestFactory);
    const slow = vi.spyOn(NestFactory, 'create');
    slow.mockImplementation((...given) => setTimeout(50).then(() => create(...given)));
    /** 되살려서 아직 앱이 없을 때, 첫째 것이 앱을 띄우는 사이에 둘째 것을 보내요. */
    const together = async (first: () => request.Test, second: () => request.Test): Promise<number[]> => {
      await change('restore', Owner).expect(201);
      slow.mockClear();
      const early = first().then(({ status }) => status);
      await vi.waitFor(() => expect(slow).toHaveBeenCalled(), { interval: 1 });
      const { status } = await second();
      return [await early, status];
    };
    const archive = () => change('archive', Owner);
    const told = () => say(on.at, Owner);
    expect(await together(archive, told)).toEqual([204, 409]);
    expect(reply).not.toHaveBeenCalled();
    expect(await together(told, archive)).toEqual([201, 409]);
    for (const spy of [chosen, slow]) spy.mockRestore();
  });

  it('서버를 다시 띄워도 보관한 채이고, 되살리면 기다리던 결정이 그대로예요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await opened(owner)];
    const { Cookie, me, workspace } = await entered(Owner);
    await raised(on.at, ['owner', me]);
    const tasks = async () => (await ask(`/api/workspaces/${workspace}/tasks`, Owner).expect(200)).body;
    const before = await tasks();
    await change('archive', Owner).expect(204);

    for (const response of [
      change('archive', Owner),
      change('move', Owner).send({ workspace }),
      ask(`${on.at}/api/team`, Cookie),
    ])
      expect((await response.expect(409)).body.message).toMatch(/^보관한 프로젝트예요\./);
    await request(on.server).put(`${on.at}/api/structure`).send(split().structure).expect(401);
    const Authorization = `Bearer ${on.app.get(Root).key}`;
    const add = request(on.server).post('/api/projects').set({ Authorization });
    await add.send({ folder: on.folder }).expect(409);

    const again = await prepared(on.app.get(Root));
    const open = vi.spyOn(again.get(ProjectApps), 'opened');
    await again.get(ProjectApps).openAll();
    expect(open.mock.calls.map(([{ id }]) => `/projects/${id}`)).toEqual([cafe]);
    await request(again.getHttpServer()).get(`${on.at}/api/team`).set({ Cookie }).expect(409);
    await again.close();

    await change('restore', Cookie).expect(403);
    await change('restore', Owner).expect(201);
    expect(await tasks()).toEqual(before);
    const changed: string[] = [];
    on.app.get(ProjectApps).changes.subscribe(({ project }) => changed.push(`/projects/${project}`));
    await setTimeout(TOPIC_MILLISECONDS);
    await invited(on.at, Owner);
    expect(changed.filter((at) => at === on.at)).toHaveLength(1);
  });
});

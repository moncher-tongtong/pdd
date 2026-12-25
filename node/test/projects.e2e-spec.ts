import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { AgentService } from '../src/features/agent/agent.service.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { DirectoryRepository } from '../src/features/directory/interfaces/directory-repository.interface.js';
import type {
  DirectoryResponse,
  WorkspaceResponse,
} from '../src/features/directory/interfaces/directory-response.interface.js';
import { FeatureRequestService } from '../src/features/feature-request/feature-request.service.js';
import type { OverviewNoticesResponse } from '../src/features/overview/interfaces/overview-response.interface.js';
import { TOPIC_MILLISECONDS } from '../src/features/live/constants/live.constant.js';
import { RequestChatRepository } from '../src/features/request-chat/interfaces/request-chat-repository.interface.js';
import { RequestPrdRepository } from '../src/features/request-prd/interfaces/request-prd-repository.interface.js';
import { TaskRepository } from '../src/features/task/interfaces/task-repository.interface.js';
import { prepared } from '../src/prepared.js';
import { ProjectApps } from '../src/project-apps.js';
import { choosing, split } from './base.js';
import { macIn } from './mac.js';
import { calls, listening, PRD, projectAt, scanned, served, signedIn, told } from './server.js';
import type { Served } from './server.js';

let on: Served;
beforeEach(async () => {
  on = await served();
});
afterEach(() => on.close());

type Method = 'get' | 'post' | 'put' | 'delete';

const workspacesIn = ({ organizations }: DirectoryResponse): WorkspaceResponse[] =>
  organizations.flatMap(({ workspaces }) => workspaces);

/** 초대하면서 바뀐 것처럼 앞서 한 일의 소식이 늦게 올 수 있어서, 기다리는 주제가 나올 때까지 읽어요. */
async function until(live: AsyncGenerator<unknown, void>, topic: string): Promise<unknown> {
  for (;;) {
    const { value } = await live.next();
    if ((value as { topic: string }).topic === topic) return value;
  }
}

/** 주인이 `at`의 프로젝트에 사람을 더하고 그 사람이 받을 코드를 만들어요. `guest`면 그 프로젝트만 보게 해요. */
async function invited(at: string, Cookie: string, guest = false): Promise<string> {
  const add = request(on.server).post(`${at}/api/team/members`).set({ Cookie });
  const { body } = await add.send({ name: '지민', roles: [], manages: false, guest }).expect(201);
  const { id } = body as { id: string };
  const invite = request(on.server).post(`${at}/api/team/members/${id}/invite`).set({ Cookie });
  return ((await invite.expect(201)).body as { code: string }).code;
}

async function accept(code: string, Cookie: string): Promise<unknown> {
  const accepting = request(on.server).post('/api/invites/accept').set({ Cookie }).send({ code });
  return (await accepting.expect(200)).body;
}

/** 받은 초대 코드로 들어온 지민이에요. */
async function joined(code: string): Promise<string> {
  const Cookie = await signedIn(on, 'jimin');
  await accept(code, Cookie);
  return Cookie;
}

describe('프로젝트를 여럿 맡은 서버', () => {
  it('로그인한 사람만 써요', async () => {
    const Cookie = await signedIn(on, 'minji');
    for (const call of calls(describeApi(await projectAt(on, on.at)), on.at)) {
      const [method, path] = call.split(' ') as [Method, string];
      const { status } = await request(on.server)[method](path);
      expect([call, status]).toEqual([call, 401]);
    }
    const { body: team } = await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(200);
    expect(team.members).toMatchObject([{ id: team.me, name: '민지', login: 'minji' }]);

    await request(on.server).delete('/api/session').set({ Cookie }).expect(204);
    await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(401);
  });

  it('한 계정으로 들어간 프로젝트만 보고, 나머지는 있는지도 몰라요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const Cookie = await joined(await invited(on.at, Owner));
    const mine = await request(on.server).get('/api/directory').set({ Cookie }).expect(200);
    expect(workspacesIn(mine.body)).toMatchObject([{ projects: [{ name: 'Shop' }] }]);
    await request(on.server).get(`${on.at}/api/team`).set({ Cookie }).expect(200);

    for (const call of calls(describeApi(await projectAt(on, cafe)))) {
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

    const accepted = await accept(await invited(cafe, Owner), Cookie);
    expect(accepted).toEqual({ project: cafe.slice('/projects/'.length) });
    const { body } = await request(on.server).get(`${cafe}/api/team`).set({ Cookie }).expect(200);
    expect(body.members).toMatchObject([{ name: '민지' }, { name: '지민', login: 'jimin' }]);
  });

  it('열린 프로젝트는 워크스페이스의 구성원에게 들어가야 볼 수 있다고 답하고, 들어가면 보여 줘요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const people = `/api/workspaces/${on.workspace}/people`;
    const { body } = await request(on.server).post(people).set({ Cookie: Owner }).send({ name: '지민' });
    const invite = request(on.server).post(`${people}/${body.id}/invite`).set({ Cookie: Owner });
    const Cookie = await joined((await invite.expect(201)).body.code);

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

  it('들어간 프로젝트에서 바뀐 것만 알리고, 팀에서 빠지면 목록이 바뀐 것만 알려요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const Cookie = await joined(await invited(on.at, Owner));
    // 초대하면서 바뀐 소식이 뒤늦게 오면 팀에서 빠진 뒤의 소식과 섞여요.
    await setTimeout(TOPIC_MILLISECONDS);
    const url = await listening(on);
    const live = told(await fetch(`${url}/api/live`, { headers: { Cookie } }));
    for (const at of [cafe, on.at]) await scanned(on, at, split().structure);
    const id = on.at.slice('/projects/'.length);
    expect(await until(live, 'map')).toEqual({ project: id, topic: 'map' });

    const { body } = await request(url).get(`${on.at}/api/team`).set({ Cookie: Owner }).expect(200);
    const { id: member } = (body as { members: { id: string }[] }).members.at(-1)!;
    await request(url).delete(`${on.at}/api/team/members/${member}`).set({ Cookie: Owner }).expect(200);
    await expect(live.next()).resolves.toEqual({ value: { topic: 'directory' }, done: false });
  });

  it('다른 프로젝트를 모두에게 열면, 새 사람을 손님으로 둘지 고를 수 있게 됐다고 알려요', async () => {
    const [cafe, Cookie] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const url = await listening(on);
    const live = told(await fetch(`${url}/api/live`, { headers: { Cookie } }));
    const newcomer = async (): Promise<string> =>
      (await request(url).get(`${on.at}/api/team/people`).set({ Cookie }).expect(200)).body.newcomer;
    expect(await newcomer()).toBe('member');
    const form = { name: 'Cafe', private: false };
    await request(url).put(`/api${cafe}`).set({ Cookie }).send(form).expect(200);
    expect(await until(live, 'team')).toMatchObject({ topic: 'team' });
    expect(await newcomer()).toBe('choice');
  });

  it('바뀐 것을 이어서 알리던 화면이 있어도 바로 꺼져요', async () => {
    const Cookie = await signedIn(on, 'minji');
    await on.app.listen(0, '127.0.0.1');
    const live = await fetch(`${await on.app.getUrl()}/api/live`, { headers: { Cookie } });
    const { closed } = live.body!.getReader();
    await Promise.all([expect(closed).rejects.toThrow(), on.app.close()]);
  });
});

describe('여러 프로젝트에서 모은 것', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => void vi.useRealTimers());

  /** 어느 프로젝트든 같은 id의 요청을 열고, 지금 때에 그 PRD의 확정을 올려요. */
  async function raised(at: string, participants: string[], id = 'share'): Promise<void> {
    const app = await projectAt(on, at);
    const request = {
      id,
      label: '공유',
      idea: '보내고 싶어요.',
      author: on.person,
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
      replaced: [],
    });
  }

  /** 에이전트가 그 요청의 대화에 답해요. */
  async function answered(at: string, id = 'share'): Promise<void> {
    const chats = (await projectAt(on, at)).get<RequestChatRepository>(RequestChatRepository);
    chats.add(id, { author: 'agent', text: '누구에게 보내요?' });
  }

  const ask = (path: string, Cookie: string) => request(on.server).get(path).set({ Cookie });

  /** Shop의 손님으로 들어온 사람이에요. */
  async function entered(Owner: string): Promise<{ Cookie: string; me: string }> {
    const Cookie = await joined(await invited(on.at, Owner, true));
    const { body: team } = await ask(`${on.at}/api/team`, Cookie).expect(200);
    return { Cookie, me: team.me };
  }

  it('들어간 프로젝트의 결정만 부른 사람의 눈으로 섞어 내놓고, 남의 워크스페이스는 없는 것과 똑같이 답해요', async () => {
    const [cafe, hidden, lab, Owner] = [
      on.register('Cafe'),
      on.register('Hidden'),
      on.register('Lab'),
      await signedIn(on, 'minji'),
    ];
    const { Cookie, me } = await entered(Owner);
    await accept(await invited(cafe, Owner, true), Cookie);
    const directory = on.app.get<DirectoryRepository>(DirectoryRepository);
    directory.addWorkspace({ ...directory.workspace(on.workspace)!, id: 'other' });
    const moved = directory.project(lab.slice('/projects/'.length))!;
    directory.keepProject({ ...moved, workspace: 'other' });

    for (const at of [cafe, on.at, hidden, lab]) {
      vi.setSystemTime(Date.now() + 1000);
      await raised(at, [on.person, me]);
    }
    await raised(on.at, [on.person], 'print');
    const told = async (Cookie: string): Promise<string[][]> => {
      const { body } = await ask(`/api/workspaces/${on.workspace}/tasks`, Cookie).expect(200);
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
    const [cafe, Owner] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const { Cookie, me } = await entered(Owner);
    let after = '';
    /** 앞서 물은 뒤로 생긴 알림과 결정할 일의 수예요. */
    const told = async (): Promise<[string[], number]> => {
      vi.setSystemTime(Date.now() + 1000);
      const { body } = await ask(`/api/notices${after}`, Cookie).expect(200);
      after = `?after=${body.cursor}`;
      const { notices, workspaces } = body as OverviewNoticesResponse;
      expect(workspaces.map(({ id }) => id)).toEqual([on.workspace]);
      return [notices.map(({ kind, project }) => `${project.name} ${kind}`), workspaces[0].waiting];
    };
    /** 바꾼 뒤에 목록이 알려 주는 것이에요. */
    const mute = async (muted: boolean): Promise<boolean[]> => {
      await request(on.server).put(`${on.at}/api/mute`).set({ Cookie }).send({ muted }).expect(204);
      const { body } = await ask('/api/directory', Cookie).expect(200);
      return workspacesIn(body).flatMap(({ projects }) => projects.map((project) => project.muted));
    };

    await raised(on.at, [me], 'before');
    expect(await told()).toEqual([[], 1]);

    await raised(on.at, [me]);
    await raised(on.at, [on.person], 'print');
    await raised(cafe, [me]);
    vi.setSystemTime(Date.now() + 1);
    for (const id of ['share', 'print']) await answered(on.at, id);
    await answered(cafe);
    expect(await told()).toEqual([['Shop task', 'Shop answered'], 2]);
    expect(await told()).toEqual([[], 2]);

    await raised(cafe, [me], 'print');
    vi.setSystemTime(Date.now() + 1);
    await accept(await invited(cafe, Owner, true), Cookie);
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
    const Cookie = await signedIn(on, 'minji');
    await raised(on.at, [on.person]);
    const tasks = (await projectAt(on, on.at)).get<TaskRepository>(TaskRepository);
    tasks.save({ ...tasks.findAll()[0], state: 'approved' });
    await on.app.get(ProjectApps).close(on.at.slice('/projects/'.length));

    const { body: notices } = await ask('/api/notices', Cookie).expect(200);
    expect(notices.workspaces).toMatchObject([{ waiting: 1 }]);
    const { body } = await ask(`/api/workspaces/${notices.workspaces[0].id}/tasks`, Cookie).expect(200);
    expect(body.mine).toMatchObject([
      { kind: 'build', topic: '멈춘 구현', reason: '확정했지만 아직 구현을 시작하지 않았어요.' },
    ]);
    vi.setSystemTime(Date.now() + 1000);
    const { body: next } = await ask(`/api/notices?after=${notices.cursor}`, Cookie).expect(200);
    expect(next.notices).toMatchObject([{ kind: 'task', body: '결정할 일이 생겼어요.' }]);
  });

  it('한 프로젝트의 데이터가 깨져도 나머지를 내놓고 Mac도 일하고, 읽지 못한 것은 알려서 보관하게 해요', async () => {
    const quiet = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const [cafe, Cookie] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const { data } = on.app.get(DirectoryService).place(cafe.slice('/projects/'.length))!;
    mkdirSync(data, { recursive: true });
    writeFileSync(join(data, 'pdd.db'), '데이터베이스가 아니에요.'.repeat(100));
    await raised(on.at, [on.person]);

    const problem = '불러오지 못해서 빠진 프로젝트가 있어요: Cafe';
    const { body: notices } = await ask('/api/notices', Cookie).expect(200);
    expect(notices).toMatchObject({ workspaces: [{ waiting: 1 }], problem });
    const workspace = `/api/workspaces/${notices.workspaces[0].id}`;
    const { body: tasks } = await ask(`${workspace}/tasks`, Cookie).expect(200);
    expect(tasks).toMatchObject({ mine: [{ project: { name: 'Shop' } }], problem });
    await ask(`${workspace}/works`, Cookie).expect(200);
    const mac = macIn(on, await listening(on), { ats: [cafe, on.at] });
    mac.on();
    await say(on.at, Cookie).expect(201);
    await mac.take('chat.reply');

    await change('archive', Cookie, cafe).expect(204);
    const { body: left } = await ask('/api/notices', Cookie).expect(200);
    expect([left.workspaces[0].waiting, left.problem]).toEqual([1, undefined]);
    quiet.mockRestore();
  });

  it('기록에는 고객이 지은 이름이 없어요', async () => {
    const [cafe, Cookie] = [on.register('민지의 카페'), await signedIn(on, 'minji')];
    const id = cafe.slice('/projects/'.length);
    const { data } = on.app.get(DirectoryService).place(id)!;
    mkdirSync(data, { recursive: true });
    writeFileSync(join(data, 'pdd.db'), '데이터베이스가 아니에요.'.repeat(100));

    const streams = [process.stdout, process.stderr].map((stream) =>
      vi.spyOn(stream, 'write').mockReturnValue(true),
    );
    await ask('/api/notices', Cookie).expect(200);
    await ask(`${cafe}/api/ideas`, Cookie).expect(500);
    await change('archive', Cookie, cafe).expect(204);
    const written = streams.flatMap((stream) => stream.mock.calls.map(([text]) => String(text)));
    for (const stream of streams) stream.mockRestore();

    for (const failed of ['프로젝트를 읽지', '구현을 계속하지', '보관할 프로젝트의 진행 중인 작업을 읽지'])
      expect(written).toContainEqual(expect.stringMatching(`${failed} .*: ${id}`));
    expect(written.filter((text) => /민지|minji/.test(text))).toEqual([]);
  });

  const say = (at: string, Cookie: string) =>
    request(on.server)
      .post(`${at}/api/requests/share/chat/messages`)
      .set({ Cookie })
      .send({ text: '링크로 보내요.' });

  /** 답을 마치지 않는 에이전트에게 그 요청의 답을 시켜요. */
  async function replying(at: string, Cookie: string): Promise<void> {
    const chat = { reply: () => new Promise<never>(() => {}) };
    const agents = choosing(() => ({ agent: 'claude', chat }));
    vi.spyOn((await projectAt(on, at)).get(AgentService), 'chosen').mockImplementation((job, person) =>
      agents.chosen(job, person),
    );
    await say(at, Cookie).expect(201);
  }

  const change = (action: string, Cookie: string, at = on.at) =>
    request(on.server).post(`/api${at}/${action}`).set({ Cookie });

  it('하고 있는 일이 있으면 보관하지 않고, 보관하면 그 프로젝트만 닫아요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const { Cookie, me } = await entered(Owner);
    for (const at of [on.at, cafe]) await raised(at, [on.person, me]);
    await replying(on.at, Owner);
    await change('archive', Cookie).expect(403);
    const { body: refused } = await change('archive', Owner).expect(409);
    expect(refused.message).toBe(
      '진행 중인 작업을 마치거나 취소한 뒤에 보관해 주세요. 진행 중인 작업: 공유(AI가 답하는 중)',
    );
    const cancel = request(on.server).delete(`${on.at}/api/requests/share/chat/reply`);
    await cancel.set({ Cookie: Owner }).expect(200);

    const app = await projectAt(on, on.at);
    const url = await listening(on);
    const live = told(await fetch(`${url}/api/live`, { headers: { Cookie: Owner } }));
    await change('archive', Owner).expect(204);
    expect(() => app.get(FeatureRequestService).list()).toThrow('닫은 데이터베이스예요');

    await scanned(on, cafe, split().structure);
    const id = cafe.slice('/projects/'.length);
    expect(await until(live, 'map')).toEqual({ project: id, topic: 'map' });
    const { body: session } = await ask('/api/session', Cookie).expect(200);
    expect(session.me.id).toBe(me);
    const { body: tasks } = await ask(`/api/workspaces/${on.workspace}/tasks`, Owner).expect(200);
    expect(tasks.mine).toMatchObject([{ project: { name: 'Cafe' } }]);
    const { body: notices } = await ask('/api/notices', Cookie).expect(200);
    expect(notices).toMatchObject({ workspaces: [] });
  });

  it('들어가지 않은 관리자가 보관하면 무엇의 일이 돌고 있는지는 알리지 않아요', async () => {
    const [cafe, Owner] = [on.register('Cafe'), await signedIn(on, 'minji')];
    const { Cookie, me } = await entered(Owner);
    const seat = request(on.server)
      .put(`/api/workspaces/${on.workspace}/people/${me}`)
      .set({ Cookie: Owner });
    await seat.send({ manages: true }).expect(200);
    await raised(cafe, [on.person]);
    await replying(cafe, Owner);
    const { body } = await change('archive', Cookie, cafe).expect(409);
    expect(body.message).toBe(
      '진행 중인 작업을 마치거나 취소한 뒤에 보관해 주세요. 진행 중인 작업: AI가 답하는 중',
    );
  });

  it('Mac의 답을 기다리던 화면에 답한 뒤에 보관해요', async () => {
    const Owner = await signedIn(on, 'minji');
    const flags = [{ name: 'dial', key: 'dial', uses: [{ file: 'A.swift', line: 1 }] }];
    await scanned(on, on.at, { ...split().structure, flags });
    const mac = macIn(on, await listening(on));
    mac.on();
    await vi.waitFor(async () => {
      const { body } = await ask('/api/directory', Owner).expect(200);
      expect(workspacesIn(body)[0].projects).toMatchObject([{ mac: { online: true } }]);
    });
    const done: string[] = [];
    const reading = ask(`${on.at}/api/flags`, Owner).then(({ status }) => done.push(`flags ${status}`));
    const { id } = await mac.take('flags.read');
    const archiving = change('archive', Owner).then(({ status }) => done.push(`archive ${status}`));
    await setTimeout(50);
    expect(done).toEqual([]);
    await mac.report(id, { end: { answer: { dial: 'on' } } });
    await Promise.all([reading, archiving]);
    expect(done).toEqual(['flags 200', 'archive 204']);
  });

  it('요청을 지우면 그 사본만 Mac이 다음에 물을 때 지우게 해요', async () => {
    const Owner = await signedIn(on, 'minji');
    for (const id of ['share', 'print']) await raised(on.at, [on.person], id);
    await request(on.server).delete(`${on.at}/api/requests/share`).set({ Cookie: Owner }).expect(204);
    const mac = macIn(on, await listening(on));
    const project = on.at.slice('/projects/'.length);
    mac.projects = [{ id: project, copies: ['share', 'print'] }];
    expect((await mac.turn()).drop).toEqual([{ project, request: 'share', removedAt: expect.any(Number) }]);
  });

  it('프로젝트의 앱이 뜨는 사이에 말과 보관이 함께 오면 먼저 온 것만 받아요', async () => {
    const Owner = await signedIn(on, 'minji');
    await raised(on.at, [on.person]);
    await change('archive', Owner).expect(204);
    const reply = vi.fn(() => new Promise<never>(() => {}));
    const agents = choosing(() => ({ agent: 'claude', chat: { reply } }));
    const chosen = vi
      .spyOn(AgentService.prototype, 'chosen')
      .mockImplementation((job, person) => agents.chosen(job, person));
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
    const Owner = await signedIn(on, 'minji');
    const { Cookie, me } = await entered(Owner);
    await raised(on.at, [on.person, me]);
    const tasks = async () => (await ask(`/api/workspaces/${on.workspace}/tasks`, Owner).expect(200)).body;
    const before = await tasks();
    await change('archive', Owner).expect(204);

    for (const response of [
      change('archive', Owner),
      change('move', Owner).send({ workspace: on.workspace }),
      ask(`${on.at}/api/team`, Cookie),
    ])
      expect((await response.expect(409)).body.message).toMatch(/^보관한 프로젝트예요\./);

    const again = await prepared(on.settings);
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

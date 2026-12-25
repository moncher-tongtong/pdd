import { randomUUID } from 'node:crypto';
import { cpSync, renameSync, rmSync } from 'node:fs';
import request from 'supertest';
import { acting } from '../src/features/account/account.service.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import type { ProjectResponse } from '../src/features/directory/interfaces/directory-response.interface.js';
import { FeatureRequestService } from '../src/features/feature-request/feature-request.service.js';
import { RequestPrdRepository } from '../src/features/request-prd/interfaces/request-prd-repository.interface.js';
import type { Prd } from '../src/features/request-prd/entities/request-prd.entity.js';
import { ONLINE_MILLISECONDS } from '../src/features/runner/constants/runner.constant.js';
import { Mac } from '../src/features/runner/interfaces/mac.interface.js';
import { RunnerService } from '../src/features/runner/runner.service.js';
import { TaskRepository } from '../src/features/task/interfaces/task-repository.interface.js';
import { split } from './base.js';
import { COPIES, COPY, MADE, macIn, ScriptedMac, SESSION } from './mac.js';
import { listening, PRD, projectAt, scanned, served, signedIn } from './server.js';
import type { Served } from './server.js';

type Method = 'get' | 'post' | 'put' | 'delete';

const OFFLINE = expect.stringContaining('연결한 Mac의 Nod가 꺼져 있거나 로그아웃돼 있어요.');
/** 사람이 화면으로 확인해야 합칠 수 있는 PRD예요. */
const SEEN: Prd = {
  ...PRD,
  rules: [...PRD.rules, { id: 'near-photo', text: '버튼이 사진 옆에 보여요.', check: 'screen' }],
};
const STEP = { kind: 'say', text: '테스트를 써요.' } as const;

let on: Served;
let url: string;
let Cookie: string;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  on = await served();
  url = await listening(on);
  Cookie = await signedIn(on, 'minji');
});
afterEach(async () => {
  await on.close();
  vi.useRealTimers();
});

const idOf = (at: string): string => at.slice('/projects/'.length);

const ask = (method: Method, path: string, body?: object, by = Cookie): request.Test =>
  request(on.server)[method](path).set({ Cookie: by }).send(body);

const chat = (id = 'share'): string => `${on.at}/api/requests/${id}/chat`;
const build = (id = 'share'): string => `${on.at}/api/requests/${id}/build`;

const read = async <Body>(path: string, by = Cookie): Promise<Body> =>
  (await ask('get', path, undefined, by).expect(200)).body as Body;

/** `path`를 다시 받아서 `shape`가 될 때까지 기다려요. */
const until = (path: string, shape: object): Promise<void> =>
  vi.waitFor(async () => expect(await read(path)).toMatchObject(shape), { timeout: 5000 });

/** 민지가 보는 첫 프로젝트예요. */
async function shop(by = Cookie): Promise<ProjectResponse> {
  const { organizations } = await read<{
    organizations: { workspaces: { projects: ProjectResponse[] }[] }[];
  }>('/api/directory', by);
  return organizations
    .flatMap(({ workspaces }) => workspaces.flatMap(({ projects }) => projects))
    .find(({ id }) => id === idOf(on.at))!;
}

/** 마지막으로 물은 지 오래돼서 서버가 꺼진 것으로 볼 때까지 기다려요. */
async function quit(mac: ScriptedMac): Promise<void> {
  mac.off();
  await vi.waitFor(async () => {
    vi.advanceTimersByTime(ONLINE_MILLISECONDS);
    expect((await shop()).mac?.online).toBe(false);
  });
}

/** 아이디어에서 나온 요청을 열어요. */
async function opened(id = 'share', prd: Prd = PRD): Promise<void> {
  const app = await projectAt(on, on.at);
  app.get(FeatureRequestService).open({
    id,
    label: '공유',
    idea: '보내고 싶어요.',
    author: on.person,
    participants: [on.person],
    direct: false,
  });
  app.get<RequestPrdRepository>(RequestPrdRepository).add(id, prd);
}

/** PRD를 확정해서 바로 만들기 시작해요. */
async function building(id = 'share', prd: Prd = PRD): Promise<void> {
  await opened(id, prd);
  await confirmed(id);
}

async function confirmed(requestId: string, prdVersion = 1): Promise<void> {
  const id = `${requestId}-${prdVersion}`;
  (await projectAt(on, on.at))
    .get<TaskRepository>(TaskRepository)
    .save({ id, requestId, prdVersion, createdAt: 0, votes: [], kind: 'prd', state: 'waiting' });
  await ask('post', `${on.at}/api/tasks/${id}/votes`, { approve: true }).expect(201);
}

/** 켜져 있는 Mac이 바로 한 번 더 묻고, 지우라는 사본을 지운 뒤에 남은 것이에요. */
async function left(mac: ScriptedMac): Promise<string[]> {
  await mac.turn();
  return mac.projects[0].copies;
}

/** 이 사람에게 조직의 역할을 넘기고 프로젝트에서 빠져요. */
async function leftTo(Heir: string): Promise<void> {
  const { me } = await read<{ me: { id: string } }>('/api/session', Heir);
  const { organizations } = await read<{ organizations: { id: string }[] }>('/api/directory');
  for (const role of ['ceo', 'cto', 'cfo']) {
    const people = `/api/organizations/${organizations[0].id}/roles/${role}/people`;
    await ask('put', `${people}/${me.id}`).expect(200);
    await ask('delete', `${people}/${on.person}`).expect(200);
  }
  await ask('delete', `${on.at}/api/team/members/${on.person}`, undefined, Heir).expect(200);
}

const say = (id = 'share'): request.Test =>
  ask('post', `${chat(id)}/messages`, { text: '링크로 보내요.' }).expect(201);

describe('프로젝트의 일을 맡은 Mac', () => {
  it('Mac에 시킨 일의 답과 진행이 앱에 그대로 보여요', async () => {
    const mac = macIn(on, url, { script: { 'agent.offer': () => ({ efforts: [], models: [] }) } });
    mac.on();
    await vi.waitFor(async () => expect(await shop()).toMatchObject({ mac: { online: true, mine: true } }));
    await opened();
    for (const [job, guide] of [
      ['chat', '짧게 답해요.'],
      ['prd', '규칙은 한 문장으로 적어요.'],
    ])
      await ask('put', `${on.at}/api/agent/mine`, { job, guide }).expect(200);
    await say();
    const first = await mac.take('chat.reply');
    expect(first.ask).toMatchObject({
      agent: 'claude',
      options: { guides: ['짧게 답해요.'] },
      turn: { request: { id: 'share' }, messages: [{ text: '링크로 보내요.' }] },
    });
    await mac.report(first.id, { told: ['누구', '누구에게'] });
    await until(chat(), { state: 'replying', messages: [{}, { author: 'agent', text: '누구에게' }] });
    await mac.report(first.id, { from: 2, end: { answer: { text: '누구에게 보내요?', session: SESSION } } });
    await until(chat(), { messages: [{}, { author: 'agent', text: '누구에게 보내요?' }] });

    const written = await mac.take('prd.write');
    expect(written.ask.options).toEqual({ guides: ['규칙은 한 문장으로 적어요.'] });
    await mac.report(written.id, { end: { problem: 'PRD를 적지 못했어요.' } });
    await say();
    const second = await mac.take('chat.reply', 2);
    expect(second.ask.turn.session).toBe(SESSION);
    await mac.report(second.id, { end: { problem: '사용량을 다 썼어요.' } });
    await until(chat(), { state: 'stopped', problem: '사용량을 다 썼어요.' });
  });

  it('만들기는 Mac이 켜질 때까지 기다리고, 대화는 꺼져 있다고 바로 알려요', async () => {
    const mac = macIn(on, url, { script: { ...COPIES, 'build.build': () => MADE } });
    await building();
    await until(build(), { state: 'building', doing: { text: OFFLINE }, cancelable: true });
    await opened('cards');
    await say('cards');
    await until(chat('cards'), { state: 'stopped', problem: OFFLINE });
    mac.on();
    await until(build(), { state: 'merged' });
    expect(mac.given.map(({ kind }) => kind)).not.toContain('chat.reply');
    expect(await read(`${on.at}/api/map`)).toMatchObject({ problems: expect.any(Array) });
  });

  it('하던 일을 놓치고 다시 켜진 Mac에는 만들던 것을 이어서 시키고, 대화는 멈췄다고 알려요', async () => {
    const script = { ...COPIES, 'agent.offer': () => ({ efforts: [], models: [] }) };
    const mac = macIn(on, url, { script });
    mac.on();
    await ask('put', `${on.at}/api/agent/mine`, { job: 'build', guide: '테스트를 먼저 써요.' }).expect(200);
    await building();
    await opened('cards');
    await say('cards');
    const [made, said] = [await mac.take('build.build'), await mac.take('chat.reply')];
    expect(made.ask.options).toEqual({ guides: ['테스트를 먼저 써요.'] });
    await mac.report(made.id, { told: [STEP] });
    await mac.report(said.id, { told: ['누구'] });
    mac.off();
    mac.on();
    const again = await mac.take('build.build', 2);
    expect(again.id).not.toBe(made.id);
    expect(again.ask).toEqual(made.ask);
    await until(chat('cards'), {
      state: 'stopped',
      problem: expect.stringContaining('하던 작업이 중간에 끊겼어요.'),
    });
    await mac.report(again.id, { end: { answer: MADE } });
    await until(build(), { state: 'merged' });
    const steps = await read<{ text: string }[]>(`${build()}/steps`);
    expect(steps.map(({ text }) => text)).toContain(
      'Mac에서 하던 작업이 끊겨서 멈춘 곳부터 계속하고 있어요.',
    );
  });

  it('서버가 다시 떠도 만들던 것을 이어서 시켜요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    const { id } = await mac.take('build.build');
    await on.restart();
    const again = await mac.take('build.build', 2);
    expect(mac.stopped).toContain(id);
    expect(await mac.report(id, { end: { answer: MADE } })).toBe(410);
    await until(build(), { state: 'building' });
    await mac.report(again.id, { end: { answer: MADE } });
    await until(build(), { state: 'merged' });
  });

  it('취소하면 Mac이 멈춘 뒤에 취소됐다고 알리고, 꺼진 Mac이면 바로 취소해요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    const { id } = await mac.take('build.build');
    await ask('delete', build()).expect(200);
    await vi.waitFor(() => expect(mac.stopped).toContain(id));
    expect(await read(build())).toMatchObject({ state: 'canceling' });
    await mac.report(id, { end: { problem: '서버에서 작업이 취소돼서 멈췄어요.' } });
    const canceled = { state: 'stopped', problem: expect.stringContaining('구현을 취소했어요.') };
    await until(build(), canceled);

    await ask('post', build()).expect(201);
    await mac.take('build.build', 2);
    await quit(mac);
    await until(build(), { state: 'building', doing: { text: OFFLINE } });
    await ask('delete', build()).expect(200);
    await until(build(), canceled);
  });

  it('같은 진행을 두 번 보내도 한 번만 적어요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    const { id } = await mac.take('build.build');
    const said = ['하나', '둘', '셋'].map((text) => ({ ...STEP, text }));
    await mac.report(id, { told: said.slice(0, 1) });
    await mac.report(id, { told: said.slice(0, 2) });
    await mac.report(id, { from: 1, told: said.slice(1) });
    const end = { answer: { ...MADE, outcome: { counted: [] } } };
    expect(await mac.report(id, { from: 3, end })).toBe(204);
    expect(await mac.report(id, { from: 3, end })).toBe(410);
    await mac.take('build.build', 2);
    const steps = await read<{ kind: string; text: string }[]>(`${build()}/steps`);
    expect(steps.filter(({ kind }) => kind === 'say').map(({ text }) => text)).toEqual(['하나', '둘', '셋']);
  });

  it('남의 Mac, 남의 프로젝트, 모르는 일의 답은 받지 않아요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    const { id } = await mac.take('build.build');
    const Harin = await signedIn(on, 'harin');
    const { me } = await read<{ me: { id: string } }>('/api/session', Harin);
    const { body } = await ask('post', '/api/organizations', { name: '작업실' }, Harin).expect(201);
    const harin = { person: me.id, workspace: (body as { workspace: string }).workspace };
    const room = on.register('Room', harin);
    const other = macIn(on, url, { person: harin.person, ats: [on.at, room] });
    const end = { answer: MADE };
    expect([await other.report(id, { end }), await mac.report('none', { end })]).toEqual([410, 410]);
    for (const [part, sent] of Object.entries(split())) {
      const put = (by: ScriptedMac, at: string): Promise<Response> =>
        by.send('PUT', `${at.slice(1)}/${part}`, sent);
      const answers = await Promise.all([put(other, on.at), put(other, '/projects/none'), put(other, room)]);
      expect(answers.map(({ status }) => status)).toEqual([404, 404, 204]);
      expect(await answers[0].text()).toBe(await answers[1].text());
    }
    other.on();
    await vi.waitFor(async () => expect(await shop()).toMatchObject({ mac: { online: true } }));
    expect(other.given).toEqual([]);

    const stranger = new ScriptedMac(url, 'none', []);
    await expect(stranger.turn()).rejects.toThrow('401');
    for (const wrong of [{}, { projects: [{ id: 1, copies: [] }], holding: [] }])
      expect((await mac.send('POST', 'turns', wrong)).status).toBe(400);
    await mac.report(id, { end: { answer: { outcome: {}, session: '--last' } } });
    await until(build(), { state: 'stopped', problem: expect.stringContaining('형식이 맞지 않아요.') });
  });

  it('로그아웃하거나 프로젝트에서 빠지면 그 Mac은 더 일하지 못해요', async () => {
    const id = on.macOf(on.person);
    /** 앱이 하는 대로 Mac을 알리고 받은 열쇠예요. */
    const admit = async (): Promise<string> => {
      const { body } = await ask('put', `/api/runners/${id}`, { name: '거실 Mac' }).expect(200);
      return (body as { token: string }).token;
    };
    const started = (token: string): ScriptedMac => {
      const mac = new ScriptedMac(url, token, [{ id: idOf(on.at), copies: [] }], COPIES);
      on.closing.push(() => mac.off());
      return mac;
    };
    const [old, token] = [await admit(), await admit()];
    await expect(started(old).turn()).rejects.toThrow('401');
    const mac = started(token);
    mac.on();
    await vi.waitFor(async () =>
      expect(await shop()).toMatchObject({ mac: { name: '거실 Mac', online: true } }),
    );
    await ask('delete', '/api/session').expect(204);
    await expect(started(token).turn()).rejects.toThrow('401 {"message":"로그인이 풀렸어요.');

    Cookie = await signedIn(on, 'minji');
    expect(await shop()).toMatchObject({ mac: { name: '거실 Mac', online: false } });
    const again = started(await admit());
    again.on();
    await building();
    const { id: made } = await again.take('build.build');
    const Jimin = await joined({ manages: true });
    await leftTo(Jimin);
    expect((await again.send('PUT', `${on.at.slice(1)}/definition`, {})).status).toBe(404);
    expect(await again.report(made, { end: { answer: MADE } })).toBe(410);
    expect((await shop(Jimin)).mac).toBeUndefined();

    await ask('post', `/api${on.at}/join`).expect(201);
    expect((await shop(Jimin)).mac).toBeUndefined();
    expect((await again.send('PUT', `${on.at.slice(1)}/definition`, {})).status).toBe(404);
    await ask('put', `/api${on.at}/runner`, { runner: id }).expect(200);
    expect(await shop(Jimin)).toMatchObject({ mac: { id } });
  });

  it('기다리는 사이에 관리자가 아니게 된 사람의 Mac은 잇지 않아요', async () => {
    const flags = [{ name: 'dial', key: 'dial', uses: [{ file: 'A.swift', line: 1 }] }];
    await scanned(on, on.at, { ...split().structure, flags });
    const mac = macIn(on, url);
    mac.on();
    await vi.waitFor(async () => expect(await shop()).toMatchObject({ mac: { online: true } }));
    const Jimin = await joined({ manages: true });
    const { me } = await read<{ me: { id: string } }>('/api/session', Jimin);
    const reading = read(`${on.at}/api/flags`);
    const { id } = await mac.take('flags.read');

    const linkable = vi.spyOn(on.app.get(DirectoryService), 'linkable');
    const linking = ask('put', `/api${on.at}/runner`, { runner: on.macOf(me.id) }, Jimin).then();
    await vi.waitFor(() => expect(linkable).toHaveBeenCalled());
    await ask('put', `${on.at}/api/team/members/${me.id}`, { roles: [], manages: false }).expect(200);
    await mac.report(id, { end: { answer: { dial: 'on' } } });
    await reading;
    expect((await linking).status).toBe(403);
    expect(await shop()).toMatchObject({ mac: { id: on.macOf(on.person), online: true } });
  });

  it('프로젝트의 관리자만 자기 Mac을 이어요', async () => {
    const link = `/api${on.at}/runner`;
    const Member = await joined({ manages: false });
    const { me } = await read<{ me: { id: string } }>('/api/session', Member);
    const [mine, theirs] = [on.macOf(on.person), on.macOf(me.id)];
    await ask('put', link, { runner: theirs }, Member).expect(403);
    await ask('delete', link, undefined, Member).expect(403);
    await ask('put', `${on.at}/api/team/members/${me.id}`, { roles: [], manages: true }).expect(200);
    const { body: stolen } = await ask('put', link, { runner: mine }, Member).expect(404);
    expect((stolen as { message: string }).message).toContain('내 Mac을 찾을 수 없어요.');
    const { body: linked } = await ask('put', link, { runner: theirs }, Member).expect(200);
    expect(linked).toMatchObject({ mac: { id: theirs, owner: '지민', mine: true, online: false } });
    expect(await shop()).toMatchObject({ mac: { id: theirs, owner: '지민', mine: false } });
    await ask('delete', link).expect(204);
    expect((await shop()).mac).toBeUndefined();

    const form = { workspace: on.workspace, name: '새 앱', runner: mine };
    await ask('post', '/api/projects', { ...form, runner: theirs }).expect(404);
    await ask('post', '/api/projects', { ...form, runner: theirs }, Member).expect(404);
    const { body: made } = await ask('post', '/api/projects', form).expect(201);
    expect(made).toMatchObject({ name: '새 앱', private: true, mac: { id: mine, mine: true } });
    await ask('post', '/api/projects', form).expect(409);
  });

  it('앱이 GitHub에 있으면 사람마다 자기 Mac을 이어서 시킨 일을 하고, 마지막으로 합친 Mac이 읽은 맵만 받아요', async () => {
    const Jimin = await joined({ manages: false });
    const { me } = await read<{ me: { id: string } }>('/api/session', Jimin);
    const own = `/api${on.at}/runner/mine`;
    const link = (runner = on.macOf(me.id)): request.Test => ask('put', own, { runner }, Jimin);
    await link().expect(409);
    const repository = 'team/shop';
    const mac = macIn(on, url, { repository });
    const theirs = macIn(on, url, {
      person: me.id,
      repository,
      script: { ...COPIES, 'build.build': () => MADE },
    });
    mac.on();
    await vi.waitFor(async () => expect(await shop(Jimin)).toMatchObject({ individual: true }));
    expect((await shop(Jimin)).myMac).toBeUndefined();
    await link(on.macOf(on.person)).expect(404);
    await link().expect(200);
    theirs.on();
    await vi.waitFor(async () =>
      expect(await shop(Jimin)).toMatchObject({ mac: { mine: false }, myMac: { mine: true, online: true } }),
    );
    const define = async (by: ScriptedMac, title: string): Promise<void> => {
      const sent = { ...split().definition, title };
      expect((await by.send('PUT', `${on.at.slice(1)}/definition`, sent)).status).toBe(204);
    };
    const title = async (): Promise<string> =>
      (await read<{ map: { title: string } }>(`${on.at}/api/map`)).map.title;
    await scanned(on, on.at, split().structure);
    await define(mac, '프로젝트의 Mac');
    await define(theirs, '지민의 Mac');
    expect(await title()).toBe('프로젝트의 Mac');

    const app = await projectAt(on, on.at);
    const text = { label: '공유', idea: '보내고 싶어요.', direct: false };
    app.get(FeatureRequestService).open({ ...text, id: 'share', author: me.id, participants: [on.person] });
    app.get<RequestPrdRepository>(RequestPrdRepository).add('share', PRD);
    await confirmed('share');
    await until(build(), { state: 'merged' });
    expect(theirs.given[0].kind).toBe('workspace.open');
    expect(mac.given).toEqual([]);
    await scanned(on, on.at, split().structure);
    await define(theirs, '지민의 Mac');
    await define(mac, '프로젝트의 Mac');
    expect(await title()).toBe('지민의 Mac');

    await ask('delete', own, undefined, Jimin).expect(204);
    expect((await shop(Jimin)).myMac).toBeUndefined();
  });

  it('하고 있는 일이 있으면 다른 Mac으로 바꾸지 않고, 바꾸면 합치지 않은 것은 다시 만들게 해요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building('share', SEEN);
    await opened('cards');
    await say('cards');
    const { id: said } = await mac.take('chat.reply');
    await mac.report(said, { end: { answer: { text: '누구에게요?', session: SESSION } } });
    await mac.report((await mac.take('prd.write')).id, { end: { problem: '못 적었어요.' } });
    const { id } = await mac.take('build.build');

    const other = randomUUID();
    const next = macIn(on, url, { id: other });
    const link = (): request.Test => ask('put', `/api${on.at}/runner`, { runner: other });
    const { body } = await link().expect(409);
    expect((body as { message: string }).message).toBe(
      '진행 중인 작업을 마치거나 취소한 뒤에 Mac을 바꿔 주세요. 진행 중인 작업: 공유(구현 중)',
    );
    await ask('delete', `/api${on.at}/runner`).expect(409);
    await mac.report(id, { end: { answer: MADE } });
    await until(build(), { state: 'built' });
    await ask('put', `/api${on.at}/runner`, { runner: on.macOf(on.person) }).expect(200);
    expect(await read(build())).toMatchObject({ state: 'built' });

    await link().expect(200);
    expect(await read(build())).toMatchObject({
      state: 'stopped',
      problem: '구현하는 Mac이 바뀌어서 처음부터 다시 구현해야 해요.',
    });
    next.on();
    await say('cards');
    expect((await next.take('chat.reply')).ask.turn.session).toBeUndefined();
    await ask('post', build()).expect(201);
    await next.take('workspace.open');
    expect(mac.given.filter(({ kind }) => kind === 'workspace.open')).toHaveLength(1);
  });

  it('하고 있는 일이 있으면 같은 Mac에서 폴더도 바꾸지 않고, 폴더를 열지 않은 Mac이면 기다리던 것이 있어도 다시 이어요', async () => {
    const link = (): request.Test => ask('put', `/api${on.at}/runner`, { runner: on.macOf(on.person) });
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    await mac.take('build.build');
    const { body } = await link().expect(409);
    expect((body as { message: string }).message).toBe(
      '진행 중인 작업을 마치거나 취소한 뒤에 폴더를 바꿔 주세요. 진행 중인 작업: 공유(구현 중)',
    );
    mac.off();
    mac.projects = [];
    mac.on();
    const unopened = expect.stringContaining('앱 폴더가 연결돼 있지 않아요.');
    await until(build(), { state: 'building', doing: { text: unopened } });
    await link().expect(200);
    expect(await read(build())).toMatchObject({ state: 'building' });
  });

  it('일할 Mac이 없으면 기다리던 것이 있어도 이을 수 있고, 새 Mac에서 처음부터 만들어요', async () => {
    const link = `/api${on.at}/runner`;
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await ask('delete', link).expect(204);
    await building();
    await until(build(), { state: 'building', doing: { text: expect.stringContaining('Mac이 없어요.') } });
    const second = randomUUID();
    const next = macIn(on, url, { id: second, script: COPIES });
    next.on();
    await ask('put', link, { runner: second }).expect(200);
    const { id } = await next.take('build.build');
    expect(mac.given).toEqual([]);

    const Jimin = await joined({ manages: true });
    const { me } = await read<{ me: { id: string } }>('/api/session', Jimin);
    const theirs = macIn(on, url, { person: me.id, script: { ...COPIES, 'build.build': () => MADE } });
    theirs.on();
    await leftTo(Jimin);
    await ask('put', link, { runner: on.macOf(me.id) }, Jimin).expect(200);
    await vi.waitFor(async () => expect(await read(build(), Jimin)).toMatchObject({ state: 'merged' }), 5000);
    expect(theirs.given.map(({ kind }) => kind).slice(0, 2)).toEqual(['workspace.open', 'build.build']);
    await vi.waitFor(() => expect(next.stopped).toContain(id));
    const steps = await read<{ text: string }[]>(`${build()}/steps`, Jimin);
    expect(steps.map(({ text }) => text)).toContain('구현하는 Mac이 바뀌어서 처음부터 다시 구현하고 있어요.');
  });

  it('꺼진 Mac을 기다리는 일이 있어도 다른 Mac으로 바꿔서 거기서 만들어요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    await mac.take('build.build');
    const Jimin = await joined({ manages: true });
    const { me } = await read<{ me: { id: string } }>('/api/session', Jimin);
    const next = macIn(on, url, { person: me.id, script: { ...COPIES, 'build.build': () => MADE } });
    next.on();
    const link = (): request.Test => ask('put', `/api${on.at}/runner`, { runner: on.macOf(me.id) }, Jimin);
    await link().expect(409);
    await quit(mac);
    await link().expect(200);
    await until(build(), { state: 'merged' });
    expect(next.given.map(({ kind }) => kind)).toContain('build.build');
  });

  it('배포하는 동안에는 Mac을 바꾸거나 끊거나 보관하지 않고, Mac이 꺼지면 끊을 수 있어요', async () => {
    const link = `/api${on.at}/runner`;
    const mac = macIn(on, url, {
      script: {
        ...COPIES,
        'build.build': () => MADE,
        'store.connect': () => null,
        'store.apps': () => [{ id: '1', name: 'Shop' }],
        'store.versions': () => [],
      },
    });
    mac.on();
    await building();
    await until(build(), { state: 'merged' });
    const key = { issuer: randomUUID(), key: 'ABCDE12345', secret: 'p8' };
    await ask('put', `${on.at}/api/release/key`, key).expect(200);
    const setting = { app: '1', notes: '더 좋아졌어요.', exempt: true };
    await ask('put', `${on.at}/api/release/setting`, setting).expect(200);
    await ask('post', `${on.at}/api/release/requests/share`).expect(201);
    await mac.take('store.upload');

    const release = { kind: 'release', id: 'share', label: '1.0.0 버전', doing: '배포하는 중' };
    expect(await read(`/api/workspaces/${on.workspace}/works`)).toMatchObject([release]);
    const other = randomUUID();
    macIn(on, url, { id: other });
    const { body } = await ask('put', link, { runner: other }).expect(409);
    expect((body as { message: string }).message).toContain('1.0.0 버전(배포하는 중)');
    await ask('put', link, { runner: on.macOf(on.person) }).expect(409);
    await ask('delete', link).expect(409);
    await ask('post', `/api${on.at}/archive`).expect(409);
    await quit(mac);
    await ask('delete', link).expect(204);
  });

  it('찍은 화면을 모두 더하면 한 번에 받는 크기를 넘어도 다 만들어요', async () => {
    const rules = Array.from({ length: 5 }, (_, at) => ({
      id: `photo-${at}`,
      text: `${at}번째 사진이 보여요.`,
    }));
    const image = Buffer.alloc(5_000_000, 'photo');
    const mac = macIn(on, url, {
      script: {
        ...COPIES,
        'build.build': () => MADE,
        'workspace.check': () => ({ ...COPY, definition: { rules } }),
        'workspace.shot': () => image.toString('base64'),
      },
    });
    mac.on();
    await building('share', { ...PRD, rules: rules.map((rule) => ({ ...rule, check: 'screen' })) });
    await until(build(), { state: 'built' });
    const { body } = await ask('get', `${build()}/shots/photo-4`).expect(200);
    expect(image.equals(body as Buffer)).toBe(true);
  });

  it('지운 요청의 사본만 지우게 하고, 모르는 요청의 사본은 그대로 둬요', async () => {
    const mac = macIn(on, url);
    mac.projects[0].copies = ['share', 'unknown'];
    mac.on();
    await opened();
    expect(await left(mac)).toEqual(['share', 'unknown']);
    await ask('delete', `${on.at}/api/requests/share`).expect(204);
    expect(await left(mac)).toEqual(['unknown']);
  });

  it('지운 요청의 아이디어를 다시 컨펌하면, Mac이 버린 것과 가리게 지운 때와 받은 때를 함께 알려요', async () => {
    const mac = macIn(on, url, { script: { ...COPIES, 'build.build': () => MADE } });
    mac.on();
    await building('share', SEEN);
    await until(build(), { state: 'built' });
    await ask('delete', `${on.at}/api/requests/share`).expect(204);
    await building();
    const [first, again] = [await mac.take('workspace.open'), await mac.take('workspace.open', 2)];
    expect(first.ask.removedAt).toBeUndefined();
    expect(again.ask.removedAt).toBeGreaterThanOrEqual(first.ask.createdAt);
    expect(again.ask.createdAt).toBeGreaterThanOrEqual(again.ask.removedAt!);
  });

  it('합친 요청의 사본은 지우게 하고, 다시 확정해서 만드는 요청의 사본은 합칠 때까지 둬요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    await building();
    await mac.report((await mac.take('build.build')).id, { end: { answer: MADE } });
    await until(build(), { state: 'merged' });

    (await projectAt(on, on.at)).get<RequestPrdRepository>(RequestPrdRepository).add('share', SEEN);
    await confirmed('share', 2);
    const { id } = await mac.take('build.build', 2);
    mac.projects[0].copies = ['share'];
    expect(await left(mac)).toEqual(['share']);
    await mac.report(id, { end: { answer: MADE } });
    await until(build(), { state: 'built' });
    expect(await left(mac)).toEqual(['share']);
    const { head } = await read<{ head: string }>(build());
    await ask('post', `${build()}/merge`, { head }).expect(201);
    await until(build(), { state: 'merged' });
    expect(await left(mac)).toEqual([]);
  });

  it('백업으로 되돌린 서버는 그 뒤에 다시 만든 것을 몰라서, 합친 요청의 사본이라고만 알려 Mac이 가리게 해요', async () => {
    const mac = macIn(on, url, { script: { ...COPIES, 'build.build': () => MADE } });
    mac.on();
    await building();
    await until(build(), { state: 'merged' });
    mac.off();
    const backup = `${on.settings.data}-backup`;
    await on.restart(() => cpSync(on.settings.data, backup, { recursive: true }));
    mac.on();
    (await projectAt(on, on.at)).get<RequestPrdRepository>(RequestPrdRepository).add('share', SEEN);
    await confirmed('share', 2);
    await until(build(), { state: 'built' });
    mac.off();
    await on.restart(() => {
      rmSync(on.settings.data, { recursive: true });
      renameSync(backup, on.settings.data);
    });
    const again = macIn(on, url);
    again.projects[0].copies = ['share'];
    expect((await again.turn()).drop).toEqual([{ project: idOf(on.at), request: 'share' }]);
  });

  it('끊었다가 같은 Mac에 다시 이으면 만들어 둔 것과 대화하던 자리를 이어서 써요', async () => {
    const link = `/api${on.at}/runner`;
    const mac = macIn(on, url, { script: { ...COPIES, 'build.build': () => MADE } });
    mac.on();
    await building('share', SEEN);
    await until(build(), { state: 'built' });
    const made = await read(build());
    await opened('cards');
    await say('cards');
    const { id } = await mac.take('chat.reply');
    await mac.report(id, { end: { answer: { text: '누구에게요?', session: SESSION } } });
    await mac.report((await mac.take('prd.write')).id, { end: { problem: '못 적었어요.' } });

    await vi.waitFor(() => ask('delete', link).expect(204));
    await ask('put', link, { runner: on.macOf(on.person) }).expect(200);
    expect(await read(build())).toEqual(made);
    await vi.waitFor(async () => expect(await shop()).toMatchObject({ mac: { online: true } }));
    await say('cards');
    expect((await mac.take('chat.reply', 2)).ask.turn.session).toBe(SESSION);
  });

  it('다른 프로젝트를 보관해도 Mac이 켜지고 꺼지는 것을 알려요', async () => {
    const cafe = on.register('Cafe');
    await ask('get', `${cafe}/api/team`).expect(200);
    await ask('post', `/api${cafe}/archive`).expect(204);
    const changed: string[] = [];
    on.app.get<Mac>(Mac).changes.subscribe((project) => changed.push(project));
    macIn(on, url).on();
    await vi.waitFor(() => expect(changed).toContain(idOf(on.at)));
  });

  it('요청을 처리하는 중이 아니어도 다른 Mac에 이어요', async () => {
    const other = randomUUID();
    macIn(on, url, { id: other });
    const project = idOf(on.at);
    const linked = await acting.exit(() =>
      on.app.get(RunnerService).link(project, { runner: other }, on.person),
    );
    expect(linked.mac?.id).toBe(other);
  });

  it('오래된 앱은 새로 받으라고 답해요', async () => {
    const mac = macIn(on, url);
    const report = { projects: [], holding: ['없는 일'] };
    const app = (version: string): request.Test => ask('get', '/api/session').set('PDD-Version', version);
    const { body } = await app('0.0.3').expect(426);
    expect(body).toEqual({ message: 'Nod 버전이 오래됐어요. 최신 버전으로 업데이트해 주세요.' });
    expect((await mac.send('POST', 'turns', report, '0.0.3')).status).toBe(426);
    for (const version of ['0.0.4', '1.0']) {
      await app(version).expect(200);
      expect((await mac.send('POST', 'turns', report, version)).status).toBe(200);
    }
  });

  it('큰 구조도 이은 Mac이 보낸 것만 읽어요', async () => {
    const structure = {
      ...split().structure,
      tests: Array.from({ length: 100_000 }, (_, at) => `Tests/${at}번째`),
    };
    const path = `${on.at.slice(1)}/structure`;
    expect((await macIn(on, url).send('PUT', path, structure)).status).toBe(204);
    expect((await new ScriptedMac(url, 'none', []).send('PUT', path, structure)).status).toBe(401);
    await ask('put', `/api${on.at}`, structure).expect(413);
  });
});

/** Shop에 손님으로 들어온 지민이에요. */
async function joined({ manages }: { manages: boolean }): Promise<string> {
  const Jimin = await signedIn(on, 'jimin');
  const members = `${on.at}/api/team/members`;
  const { body } = await ask('post', members, { name: '지민', roles: [], manages, guest: true }).expect(201);
  const { body: invite } = await ask('post', `${members}/${(body as { id: string }).id}/invite`).expect(201);
  await ask('post', '/api/invites/accept', { code: (invite as { code: string }).code }, Jimin).expect(200);
  return Jimin;
}

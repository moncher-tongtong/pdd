import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { describe as describeApi } from '../src/commands/openapi.command.js';
import { AgentService } from '../src/features/agent/agent.service.js';
import type { Agent } from '../src/features/agent/interfaces/agents.interface.js';
import { DirectoryService } from '../src/features/directory/directory.service.js';
import { FeatureRequestService } from '../src/features/feature-request/feature-request.service.js';
import { IdeaRepository } from '../src/features/idea/interfaces/idea-repository.interface.js';
import { BEAT_MILLISECONDS } from '../src/features/live/constants/live.constant.js';
import type { BuildAgent } from '../src/features/request-build/interfaces/build-agent.interface.js';
import { RequestBuildRepository } from '../src/features/request-build/interfaces/request-build-repository.interface.js';
import { RequestChatRepository } from '../src/features/request-chat/interfaces/request-chat-repository.interface.js';
import { secret } from '../src/features/sign-in/sign-in.service.js';
import { TaskRepository } from '../src/features/task/interfaces/task-repository.interface.js';
import { MacAppWorkspace } from '../src/infrastructure/runner/mac-app.workspace.js';
import { SharedDatabase } from '../src/infrastructure/sqlite/shared-database.js';
import { SqliteAdminRepository } from '../src/infrastructure/sqlite/sqlite-admin.repository.js';
import { prepared, preparedAdmin } from '../src/prepared.js';
import { ProjectApps } from '../src/project-apps.js';
import { Settings } from '../src/settings.js';
import { choosing } from './base.js';
import { addressed, callsOf } from './calls.js';
import type { Method } from './calls.js';
import { COPIES, macIn } from './mac.js';
import {
  begun,
  chosen,
  entered,
  listening,
  PRD,
  projectAt,
  raised,
  returned,
  served,
  signedIn,
  told,
} from './server.js';
import type { Served } from './server.js';

/** 고객이 이름과 글마다 섞어 적은 말이에요. */
const MARK = '고객만 아는 말';
/** 운영자가 적은 까닭이에요. */
const REASON = '약관을 어겼어요';
const SUSPENDED = '이용이 정지된 조직이에요. 서비스 운영자에게 문의해 주세요.';
const SEATED =
  '아직 조직에 있는 사람이에요. 조직의 관리자에게 내보내 달라고 하거나 혼자 관리하던 조직이면 조직부터 지워 주세요: 민지네';

let on: Served;
let admin: INestApplication;
/** 운영자의 브라우저에 남은 쿠키예요. */
let operator: string;
let minji: string;
/** 민지의 조직이에요. */
let organization: string;
let project: string;

beforeEach(async () => {
  on = await served();
  admin = await preparedAdmin(on.settings, on.app);
  operator = (await entered(admin, 'operator')).Cookie!;
  minji = await signedIn(on, 'minji');
  const { body } = await ask(minji, 'get', '/api/directory').expect(200);
  organization = body.organizations[0].id;
  project = on.at.slice('/projects/'.length);
});
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await admin.close();
  await on.close();
});

const ask = (Cookie: string, method: Method, address: string, body?: object): request.Test =>
  request(on.server)[method](address).set({ Cookie }).send(body);

/** 운영자가 화면에서 누른 것이에요. */
const operate = (method: Method, address: string, body?: object): request.Test =>
  request(admin.getHttpServer())
    [method](address)
    .set({ Cookie: operator, Origin: on.settings.admin.url })
    .send(body);

/** `target`은 `/api/people/<id>`처럼 적어요. */
const suspend = (target: string, suspended = true): request.Test =>
  operate('put', `${target}/suspension`, { suspended, reason: REASON }).expect(200);

const idOf = async (Cookie: string): Promise<string> =>
  (await ask(Cookie, 'get', '/api/session').expect(200)).body.me.id;

/** 데이터 폴더의 어느 파일에든 이 말이 있는지예요. */
const isAnywhere = (word: string): boolean =>
  readdirSync(on.settings.data, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .some(({ parentPath, name }) => readFileSync(join(parentPath, name)).includes(word));

/** `agent`가 할 줄 아는 일 말고는 마치지 않는 에이전트를 고르게 해요. */
function working(agent?: Partial<Agent>): void {
  const never = () => new Promise<never>(() => {});
  const agents = choosing(() => ({ agent: 'claude', chat: { reply: never }, ...agent }));
  const { prototype } = AgentService;
  vi.spyOn(prototype, 'chosen').mockImplementation((job, person) => agents.chosen(job, person));
  vi.spyOn(prototype, 'again').mockImplementation((job, person, from) => agents.again(job, person, from));
}

/** 하린이 민지에게 받은 초대 코드로 Shop과 그 워크스페이스에 들어와요. */
async function harinJoined(): Promise<{ Cookie: string; id: string }> {
  const Cookie = await signedIn(on, 'harin');
  const members = `${on.at}/api/team/members`;
  const seat = { name: '하린', roles: [], manages: false };
  const { id: seated } = (await ask(minji, 'post', members, seat).expect(201)).body;
  const { code } = (await ask(minji, 'post', `${members}/${seated}/invite`).expect(201)).body;
  await ask(Cookie, 'post', '/api/invites/accept', { code }).expect(200);
  return { Cookie, id: await idOf(Cookie) };
}

describe('운영자', () => {
  it('운영자 화면은 로그인하기 전에도 운영자의 주소에서만 떠요', async () => {
    const web = mkdtempSync(join(tmpdir(), 'pdd-web-'));
    writeFileSync(join(web, 'index.html'), '<title>Nod 운영</title>');
    const hosted = await preparedAdmin(on.settings, on.app, web);
    const open = (path: string, Host: string): request.Test =>
      request(hosted.getHttpServer()).get(path).set({ Host });
    const { text, headers } = await open('/', '127.0.0.1').expect(200);
    expect(text).toContain('Nod 운영');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    await open('/', 'evil.example').expect(403);
    await open('/healthz', '10.0.0.7').expect(200);
    await hosted.close();
    rmSync(web, { recursive: true });
  });

  it('운영자가 아니면 어떤 요청에도 답하지 않아요', async () => {
    expect(await entered(admin, 'minji')).toMatchObject({ location: '/#/refused', Cookie: undefined });
    const refuses = async (Cookie = ''): Promise<void> => {
      for (const { method, path, body } of callsOf(describeApi(admin))) {
        const address = path.replace('{id}', organization);
        const answer = await request(admin.getHttpServer())
          [method](address)
          .set({ Cookie, Origin: on.settings.admin.url })
          .send(body);
        expect([method, path, answer.status, answer.text]).toEqual([
          method,
          path,
          401,
          expect.not.stringContaining(organization),
        ]);
      }
    };
    await refuses();
    await refuses(minji);
    await refuses(minji.replace('pdd_session', 'pdd_operator'));

    await operate('get', '/api/operator').expect(200, { login: 'operator' });
    vi.useFakeTimers({ now: Date.now() + 12 * 60 * 60 * 1000, toFake: ['Date'] });
    await refuses(operator);
    vi.useRealTimers();
    await operate('get', '/api/operator').expect(200);
    (on.settings.admin.operators as number[]).pop();
    await refuses(operator);
  });

  it('취소하면 처음 화면으로 돌아가고, 로그아웃하면 그 쿠키는 쓸 수 없어요', async () => {
    const { headers } = await request(admin.getHttpServer()).get('/sign-in/github').expect(302);
    const state = new URL(headers.location).searchParams.get('state');
    const canceled = await request(admin.getHttpServer())
      .get('/sign-in/github/callback')
      .query({ error: 'access_denied', state })
      .set({ Cookie: headers['set-cookie'][0].split(';')[0] })
      .expect(302);
    expect(canceled.headers.location).toBe('/');
    await operate('delete', '/api/operator').expect(204);
    await operate('get', '/api/operator').expect(401);
  });

  it('운영자의 쿠키는 스크립트가 읽지 못하고, 다른 사이트가 부를 때 실리지 않아요', async () => {
    const flags = async (): Promise<string[]> =>
      (await entered(admin, 'operator')).kept
        .filter((cookie) => !cookie.includes('1970'))
        .map((cookie) => cookie.replace(/=[^;]+/, '').replace(/ Expires=[^;]+;/, ''));
    expect(await flags()).toEqual([
      'pdd_operator_sign_in; Max-Age=600; Path=/sign-in; HttpOnly; SameSite=Lax',
      'pdd_operator; Max-Age=43200; Path=/; HttpOnly; SameSite=Strict',
    ]);
    await admin.close();
    const { data, url, github, admin: listed } = on.settings;
    const hosted = new Settings(data, url, github, { ...listed, url: 'https://127.0.0.1' });
    admin = await preparedAdmin(hosted, on.app);
    expect(await flags()).toEqual([
      'pdd_operator_sign_in; Max-Age=600; Path=/sign-in; HttpOnly; Secure; SameSite=Lax',
      'pdd_operator; Max-Age=43200; Path=/; HttpOnly; Secure; SameSite=Strict',
    ]);
  });

  it('다른 사이트가 시킨 변경은 받지 않아요', async () => {
    const changes = callsOf(describeApi(admin)).filter(({ method }) => method !== 'get');
    for (const Origin of [undefined, 'null', 'http://evil.example', on.settings.admin.url + ':3000'])
      for (const { method, path, body } of changes) {
        const asked = request(admin.getHttpServer())[method](path.replace('{id}', organization));
        const { status } = await asked.set({ Cookie: operator, ...(Origin && { Origin }) }).send(body);
        expect([Origin, method, path, status]).toEqual([Origin, method, path, 403]);
      }
    await operate('get', '/api/audit').expect(200, []);
    const rebound = request(admin.getHttpServer()).get('/api/organizations');
    await rebound.set({ Cookie: operator, Host: 'evil.example' }).expect(403);
  });

  it('어떤 답이든 다른 곳의 스크립트와 다른 사이트의 틀을 막아요', async () => {
    const broken = request(admin.getHttpServer()).put('/api/people/x/suspension').type('json').send('{');
    for (const [asked, status] of [
      [operate('get', '/api/organizations'), 200],
      [request(admin.getHttpServer()).get('/api/organizations'), 401],
      [request(admin.getHttpServer()).get('/api/organizations').set({ Host: 'evil.example' }), 403],
      [operate('get', '/none'), 404],
      [broken, 400],
    ] as const) {
      const answer = await asked.expect(status);
      expect(answer.get('Content-Security-Policy')).toBe(
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
      );
    }
  });

  it('조직과 사람이 얼마나 쓰고 있는지 알려요', async () => {
    const harin = await harinJoined();
    await ask(minji, 'post', '/api/workspaces', { organization, name: '연구소' }).expect(201);
    await ask(minji, 'post', `/api/projects/${project}/archive`).expect(204);
    const { body: organizations } = await operate('get', '/api/organizations').expect(200);
    const { body: people } = await operate('get', '/api/people').expect(200);
    const seen = people.map(({ lastSeenAt }: { lastSeenAt: number }) => lastSeenAt);
    expect(organizations).toEqual([
      {
        id: organization,
        name: '민지네',
        createdAt: expect.any(Number),
        workspaces: 2,
        projects: 1,
        people: 2,
        managers: ['minji'],
        lastUsedAt: Math.max(...seen),
      },
    ]);
    const seats = { createdAt: expect.any(Number), organizations: [{ id: organization, name: '민지네' }] };
    expect(people).toEqual([
      { id: on.person, login: 'minji', name: '민지', lastSeenAt: seen[0], ...seats },
      { id: harin.id, login: 'harin', name: '하린', lastSeenAt: seen[1], ...seats },
    ]);
  });

  it('운영자의 답에는 고객이 적은 글과 이름이 없어요', async () => {
    const app = await raised(on, { text: MARK, prd: { ...PRD, can: MARK } });
    app.get<IdeaRepository>(IdeaRepository).add({
      id: 'a',
      label: MARK,
      body: MARK,
      author: on.person,
      createdAt: 0,
    });
    app
      .get<RequestChatRepository>(RequestChatRepository)
      .add('share', { author: 'person', member: on.person, text: MARK });
    const { at } = on;
    await ask(minji, 'post', `${at}/api/team/roles`, { label: MARK }).expect(201);
    const seat = { name: MARK, roles: [], manages: true };
    await ask(minji, 'post', `${at}/api/team/members`, seat).expect(201);
    await ask(minji, 'put', `/api/projects/${project}`, { name: MARK, private: true }).expect(200);
    await ask(minji, 'put', `/api/workspaces/${on.workspace}`, { name: MARK }).expect(200);
    await ask(minji, 'put', `/api/runners/${on.macOf(on.person)}`, { name: MARK }).expect(200);
    expect((await ask(minji, 'get', '/api/directory').expect(200)).body).toMatchObject({
      organizations: [{ workspaces: [{ projects: [{ mac: { name: MARK } }] }] }],
    });
    for (const address of [
      '/api/directory',
      `${at}/api/team`,
      `${at}/api/ideas`,
      `${at}/api/requests/share/chat`,
      `${at}/api/requests/share/prd`,
    ])
      expect((await ask(minji, 'get', address).expect(200)).text).toContain(MARK);

    const reads = callsOf(describeApi(admin)).filter(({ method }) => method === 'get');
    for (const target of [`/api/organizations/${organization}`, `/api/people/${on.person}`]) {
      for (const suspended of [true, false]) {
        expect((await suspend(target, suspended)).text).not.toContain(MARK);
        for (const { method, path } of reads) {
          const { text } = await operate(method, path).expect(200);
          expect([path, text.includes(MARK)]).toEqual([path, false]);
        }
      }
    }
  });

  it('멈춘 사람은 바로 나가고 다시 들어오지 못해요', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const harin = await signedIn(on, 'harin');
    const id = await idOf(harin);
    const verifier = secret();
    const { cookie, asked } = await begun(on, verifier);
    const back = await returned(on, cookie, await chosen(asked, 'harin'));
    const live = told(await fetch(`${await listening(on)}/api/live`, { headers: { Cookie: harin } }));
    const ended = live.next();

    const { body: row } = await suspend(`/api/people/${id}`);
    expect(row).toMatchObject({ id, login: 'harin', suspended: { reason: REASON } });
    await ask(harin, 'get', '/api/session').expect(200, {});
    await ask(harin, 'get', '/api/directory').expect(401);
    const code = back.searchParams.get('code');
    await ask('', 'post', '/api/session', { code, verifier }).expect(403);
    vi.advanceTimersByTime(BEAT_MILLISECONDS);
    expect(await ended).toEqual({ done: true, value: undefined });

    const again = await begun(on, verifier);
    const refused = await returned(on, again.cookie, await chosen(again.asked, 'harin'));
    expect([...refused.searchParams]).toEqual([
      ['problem', '이용이 정지된 계정이에요. 서비스 운영자에게 문의해 주세요.'],
    ]);

    await suspend(`/api/people/${id}`, false);
    expect(await idOf(await signedIn(on, 'harin'))).toBe(id);
  });

  it('멈춘 조직은 이름과 까닭만 보이고, 되살리면 만들던 것이 이어져요', async () => {
    const building = vi.fn<BuildAgent['build']>(
      (_turn, _schema, _onStep, signal) =>
        new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason as Error))),
    );
    working({ build: { build: building } });
    vi.spyOn(MacAppWorkspace.prototype, 'open').mockResolvedValue([]);
    const app = await raised(on);
    const tasks = app.get<TaskRepository>(TaskRepository);
    tasks.save({ ...tasks.findAll()[0], state: 'approved' });
    app
      .get<RequestBuildRepository>(RequestBuildRepository)
      .wait({ requestId: 'share', prdVersion: 1, merges: false });
    await on.app.get(ProjectApps).close(project);
    const works = async (): Promise<unknown> =>
      (await ask(minji, 'get', `/api/workspaces/${on.workspace}/works`).expect(200)).body;
    const made = [{ kind: 'building', id: 'share', project: { id: project } }];
    expect(await works()).toMatchObject(made);
    await vi.waitFor(() => expect(building).toHaveBeenCalledTimes(1));
    const { text: before } = await ask(minji, 'get', '/api/directory').expect(200);

    const { body: row } = await suspend(`/api/organizations/${organization}`);
    expect(row).toMatchObject({ id: organization, suspended: { at: expect.any(Number), reason: REASON } });
    expect(building.mock.calls[0][3].aborted).toBe(true);
    const seen = { id: organization, title: '민지네', manages: false, workspaces: [], problem: SUSPENDED };
    await ask(minji, 'get', '/api/directory').expect(200, { organizations: [seen] });
    const ids: Record<string, string> = {
      organizations: organization,
      workspaces: on.workspace,
      projects: project,
      people: on.person,
    };
    const inside = [
      // Mac은 조직이 아니라 사람의 것이라 빼요.
      ...callsOf(describeApi(on.app)).filter(
        ({ path }) => path.includes('{') && path !== '/api/runners/{id}',
      ),
      ...callsOf(describeApi(app), '/projects/{id}'),
    ];
    for (const { method, path, body } of inside) {
      const address = addressed(path, (before) => ids[before] ?? 'share');
      const answer = await ask(minji, method, address, body);
      expect([method, path, answer.status, answer.body.message]).toEqual([method, path, 403, SUSPENDED]);
    }
    await ask(minji, 'post', '/api/workspaces', { organization, name: '새 팀' }).expect(403);
    expect(on.app.get(DirectoryService).place(project)).toBeUndefined();
    expect(building).toHaveBeenCalledTimes(1);

    await suspend(`/api/organizations/${organization}`, false);
    expect((await ask(minji, 'get', '/api/directory').expect(200)).text).toBe(before);
    expect(await works()).toMatchObject(made);
    await vi.waitFor(() => expect(building).toHaveBeenCalledTimes(2));
  });

  it('조직을 멈추면 에이전트에게 시킨 일을 모두 그치고, 뒤늦게 끝나도 닫은 프로젝트에 적지 않아요', async () => {
    const asked: { signal: AbortSignal; fail: () => void }[] = [];
    const held = (signal: AbortSignal): Promise<never> =>
      new Promise((_, reject) => asked.push({ signal, fail: () => reject(new Error('끊겼어요.')) }));
    working({
      chat: { reply: (_turn, _onText, signal) => held(signal) },
      idea: { write: (_source, _schema, signal) => held(signal) },
      prd: { write: (_source, _schema, signal) => held(signal) },
    });
    await raised(on);
    const share = `${on.at}/api/requests/share`;
    await ask(minji, 'post', `${share}/chat/messages`, { text: '친구요' }).expect(201);
    await ask(minji, 'post', `${share}/prd`).expect(201);
    await ask(minji, 'post', `${on.at}/api/ideas`, { label: '인쇄', body: '인쇄요' }).expect(201);

    await suspend(`/api/organizations/${organization}`);
    expect(asked.map(({ signal }) => signal.aborted)).toEqual([true, true, true]);
    // 적으려다 실패하면 아무도 받지 않는 오류가 되어 Vitest가 실패해요.
    for (const { fail } of asked) fail();
  });

  it('조직을 멈추면 Mac도 하던 것을 그치고, 되살리면 이어서 만들어요', async () => {
    const mac = macIn(on, await listening(on), { script: COPIES });
    mac.on();
    await raised(on);
    await ask(minji, 'post', `${on.at}/api/tasks/share/votes`, { approve: true }).expect(201);
    await ask(minji, 'post', `${on.at}/api/requests/share/chat/messages`, { text: '친구요' }).expect(201);
    const [made, said] = [await mac.take('build.build'), await mac.take('chat.reply')];

    await suspend(`/api/organizations/${organization}`);
    await vi.waitFor(() => expect([...mac.stopped]).toEqual(expect.arrayContaining([made.id, said.id])));
    mac.holding = [];
    expect(await mac.report(made.id, { end: { problem: '멈췄어요.' } })).toBe(410);
    expect((await mac.send('PUT', `projects/${project}/definition`, {})).status).toBe(404);

    await suspend(`/api/organizations/${organization}`, false);
    await ask(minji, 'get', `${on.at}/api/requests/share/build`).expect(200);
    expect((await mac.take('build.build', 2)).ask).toEqual(made.ask);
  });

  it.each([
    ['idea.write', 'ideas', { label: '인쇄', body: '인쇄요' }],
    ['prd.write', 'requests/share/prd', {}],
  ] as const)('조직을 멈추면 Mac이 적던 것도 바로 그쳐요: %s', async (kind, path, body) => {
    const mac = macIn(on, await listening(on));
    mac.on();
    const app = await raised(on);
    app
      .get<RequestChatRepository>(RequestChatRepository)
      .add('share', { author: 'person', member: on.person, text: '친구요' });
    await ask(minji, 'post', `${on.at}/api/${path}`, body).expect(201);
    const { id } = await mac.take(kind);
    await suspend(`/api/organizations/${organization}`);
    await vi.waitFor(() => expect(mac.stopped).toContain(id));
  });

  it('지운 조직의 파일과 줄은 하나도 남지 않아요', async () => {
    const harin = await signedIn(on, 'harin');
    const { body: kept } = await ask(harin, 'post', '/api/organizations', { name: '작업실' }).expect(201);
    const room = on.register('Room', { person: await idOf(harin), workspace: kept.workspace });
    const cafe = on.register('Cafe');
    for (const at of [on.at, room, cafe]) (await projectAt(on, at)).get(FeatureRequestService).list();
    await ask(minji, 'put', `/api/workspaces/${on.workspace}`, { name: MARK }).expect(200);
    await ask(minji, 'post', `/api/workspaces/${on.workspace}/people`, { name: MARK }).expect(201);
    const seat = { name: MARK, roles: [], manages: false };
    const { body: added } = await ask(minji, 'post', `${on.at}/api/team/members`, seat).expect(201);
    await ask(minji, 'post', `${on.at}/api/team/members/${added.id}/invite`).expect(201);
    await ask(minji, 'put', `${on.at}/api/mute`, { muted: true }).expect(204);
    await ask(minji, 'post', `/api${cafe}/archive`).expect(204);
    const off = { isOn: false, reason: REASON };
    await operate('put', `/api/switches/build/organizations/${organization}`, off).expect(200);

    const target = `/api/organizations/${organization}`;
    const deletion = { name: '민지네', reason: REASON };
    await operate('post', `${target}/deletion`, deletion).expect(409);
    await suspend(target);
    await operate('post', `${target}/deletion`, { ...deletion, name: '민지' }).expect(400);
    await operate('post', `${target}/deletion`, deletion).expect(204);

    expect(readdirSync(join(on.settings.data, 'projects'))).toEqual([room.slice('/projects/'.length)]);
    expect(isAnywhere(MARK)).toBe(false);
    const shared = new DatabaseSync(join(on.settings.data, 'pdd.db'), { readOnly: true });
    const tables = shared.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all();
    const gone = [organization, on.workspace, project, cafe.slice('/projects/'.length), added.id];
    for (const { name } of tables.filter(({ name }) => name !== 'audit')) {
      const rows = JSON.stringify(shared.prepare(`SELECT * FROM ${name as string}`).all());
      expect([name, gone.filter((id) => rows.includes(id))]).toEqual([name, []]);
    }
    shared.close();

    await ask(minji, 'get', '/api/directory').expect(200, { organizations: [] });
    const { body: left } = await ask(harin, 'get', '/api/directory').expect(200);
    expect(left.organizations).toMatchObject([{ id: kept.id, workspaces: [{ projects: [{}] }] }]);
    await ask(harin, 'get', `${room}/api/team`).expect(200);
    await operate('post', `${target}/deletion`, deletion).expect(404);
  });

  it('지운 사람의 이름은 어느 파일에도 남지 않아요', async () => {
    working();
    const harin = await harinJoined();
    await ask(harin.Cookie, 'put', '/api/account', { name: '새 하린' }).expect(200);
    const mac = `/api/runners/${on.macOf(harin.id)}`;
    await ask(harin.Cookie, 'put', mac, { name: '하린의 Mac' }).expect(200);
    on.register('Room', { person: harin.id, workspace: on.workspace });
    const app = await raised(on, { participants: [on.person, harin.id] });
    await ask(harin.Cookie, 'post', `${on.at}/api/tasks/share/votes`, { approve: true }).expect(201);
    const chat = `${on.at}/api/requests/share/chat`;
    await ask(harin.Cookie, 'post', `${chat}/messages`, { text: '친구요' }).expect(201);
    const ideas = app.get<IdeaRepository>(IdeaRepository);
    ideas.add({ id: 'a', label: '인쇄', body: '인쇄요', author: on.person, createdAt: 0 });
    ideas.join('a', on.person);
    ideas.addSummary('a', { proposal: '인쇄해요' });
    await ask(harin.Cookie, 'post', `${on.at}/api/ideas/a/opinions`, { text: '찬성이에요' }).expect(201);
    await ask(minji, 'post', `${on.at}/api/ideas/a/confirmation`).expect(201);
    const names = async (): Promise<string[]> => {
      const { body: said } = await ask(minji, 'get', chat).expect(200);
      const { body: task } = await ask(minji, 'get', `${on.at}/api/tasks/share`).expect(200);
      return [said.messages[0].name, task.votes[0].name];
    };
    expect(await names()).toEqual(['새 하린', '새 하린']);

    const target = `/api/people/${harin.id}`;
    const deletion = { login: 'harin', reason: REASON };
    await operate('post', `${target}/deletion`, deletion).expect(409);
    await suspend(target);
    const { body: seated } = await operate('post', `${target}/deletion`, deletion).expect(409);
    expect(seated.message).toBe(SEATED);
    await ask(minji, 'delete', `/api/organizations/${organization}/people/${harin.id}`).expect(200);
    await operate('post', `${target}/deletion`, { ...deletion, login: 'hari' }).expect(400);
    expect(isAnywhere('하린') && isAnywhere('harin')).toBe(true);
    await operate('post', `${target}/deletion`, deletion).expect(204);

    expect([isAnywhere('하린'), isAnywhere('harin')]).toEqual([false, false]);
    expect(await names()).toEqual(['나간 사람', '나간 사람']);
    await operate('post', `${target}/deletion`, deletion).expect(404);
    const { body: people } = await operate('get', '/api/people').expect(200);
    expect(people).toMatchObject([{ login: 'minji' }]);
    expect(await idOf(await signedIn(on, 'harin'))).not.toBe(harin.id);
  });

  it('조직을 혼자 관리하던 사람도 그 조직부터 지우면 지울 수 있어요', async () => {
    const [target, own] = [`/api/people/${on.person}`, `/api/organizations/${organization}`];
    await suspend(target);
    const deletion = { login: 'minji', reason: REASON };
    const { body: seated } = await operate('post', `${target}/deletion`, deletion).expect(409);
    expect(seated.message).toBe(SEATED);
    await suspend(own);
    await operate('post', `${own}/deletion`, { name: '민지네', reason: REASON }).expect(204);
    await operate('post', `${target}/deletion`, deletion).expect(204);
  });

  it('바꾼 일은 모두 누가 왜 했는지 남아요', async () => {
    const id = await idOf(await signedIn(on, 'harin'));
    const [person, company] = [`/api/people/${id}`, `/api/organizations/${organization}`];
    for (const target of [person, company]) {
      await operate('put', `${target}/suspension`, { suspended: true, reason: ' ' }).expect(400);
      for (const suspended of [true, false, true]) await suspend(target, suspended);
    }
    const listed = async (): Promise<unknown[]> => {
      const { body } = await operate('get', '/api/audit').expect(200);
      return body.map((audit: Record<string, unknown>) => {
        expect(audit).toMatchObject({ id: expect.any(Number), at: expect.any(Number) });
        expect([audit.operator, audit.reason]).toEqual(['operator', REASON]);
        return [audit.action, audit.target, audit.label];
      });
    };
    const ofOrganization = [
      ['organization.suspend', organization, '민지네'],
      ['organization.restore', organization, '민지네'],
      ['organization.suspend', organization, '민지네'],
    ];
    const ofPerson = (label: string): string[][] =>
      ['person.suspend', 'person.restore', 'person.suspend'].map((action) => [action, id, label]);
    expect(await listed()).toEqual([...ofOrganization, ...ofPerson('harin')]);

    await operate('post', `${person}/deletion`, { login: 'harin', reason: REASON }).expect(204);
    await operate('post', `${company}/deletion`, { name: '민지네', reason: REASON }).expect(204);
    expect(await listed()).toEqual([
      ['organization.delete', organization, '민지네'],
      ['person.delete', id, ''],
      ...ofOrganization,
      ...ofPerson(''),
    ]);
  });

  it('남기지 못하면 바꾸지도 않아요', async () => {
    vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    on.app.get(SharedDatabase).run('ALTER TABLE audit RENAME TO lost');
    const target = `/api/organizations/${organization}`;
    await operate('put', `${target}/suspension`, { suspended: true, reason: REASON }).expect(500);
    const { body } = await operate('get', '/api/organizations').expect(200);
    expect(body[0].suspended).toBeUndefined();
  });

  it('지우다 꺼져도 다시 지울 수 있어요', async () => {
    vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    (await projectAt(on, on.at)).get(FeatureRequestService).list();
    const target = `/api/organizations/${organization}`;
    const deletion = { name: '민지네', reason: REASON };
    await suspend(target);
    vi.spyOn(SqliteAdminRepository.prototype, 'deleteOrganization').mockImplementationOnce(() => {
      throw new Error('파일만 지우고 꺼졌어요.');
    });
    await operate('post', `${target}/deletion`, deletion).expect(500);
    await admin.close();

    const again = await prepared(on.settings);
    admin = await preparedAdmin(on.settings, again);
    operator = (await entered(admin, 'operator')).Cookie!;
    const { body: left } = await operate('get', '/api/organizations').expect(200);
    expect(left).toMatchObject([{ id: organization, suspended: { reason: REASON } }]);
    await operate('post', `${target}/deletion`, deletion).expect(204);
    await operate('get', '/api/organizations').expect(200, []);
    expect(readdirSync(join(on.settings.data, 'projects'))).toEqual([]);
    await again.close();
  });

  it('지우고 있는 조직은 되살리거나 또 지우지 못하고, 지우지 못했으면 다시 할 수 있어요', async () => {
    vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const target = `/api/organizations/${organization}`;
    const deletion = { name: '민지네', reason: REASON };
    await suspend(target);
    let fail!: () => void;
    const erasing = new Promise<void>((_, reject) => (fail = () => reject(new Error('지우지 못했어요.'))));
    const erase = vi.spyOn(on.app.get(ProjectApps), 'erase').mockReturnValue(erasing);
    const first = operate('post', `${target}/deletion`, deletion).then(({ status }) => status);
    await vi.waitFor(() => expect(erase).toHaveBeenCalled());
    const restoring = { suspended: false, reason: REASON };
    await operate('put', `${target}/suspension`, restoring).expect(409);
    await operate('post', `${target}/deletion`, deletion).expect(409);
    fail();
    expect(await first).toBe(500);

    erase.mockRestore();
    await operate('post', `${target}/deletion`, deletion).expect(204);
    const { body } = await operate('get', '/api/audit').expect(200);
    const actions = body.map(({ action }: { action: string }) => action);
    expect(actions).toEqual(['organization.delete', 'organization.suspend']);
  });

  it('운영자 서버를 꺼도 고객의 프로젝트는 그대로 떠 있어요', async () => {
    const app = await projectAt(on, on.at);
    await admin.close();
    expect(await projectAt(on, on.at)).toBe(app);
    expect(app.get(FeatureRequestService).list()).toEqual([]);
  });
});

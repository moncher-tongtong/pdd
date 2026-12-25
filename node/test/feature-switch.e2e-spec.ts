import { setTimeout } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SWITCHES } from '../src/features/feature-switch/constants/feature-switch.constant.js';
import type { SwitchId } from '../src/features/feature-switch/entities/feature-switch.entity.js';
import { IdeaRepository } from '../src/features/idea/interfaces/idea-repository.interface.js';
import { TOPIC_MILLISECONDS } from '../src/features/live/constants/live.constant.js';
import type { Prd } from '../src/features/request-prd/entities/request-prd.entity.js';
import type {
  StatusAction,
  StatusGroup,
} from '../src/features/request-status/interfaces/request-status-response.interface.js';
import type { TaskResponse } from '../src/features/task/interfaces/task-response.interface.js';
import { preparedAdmin } from '../src/prepared.js';
import { FOUND } from './base.js';
import type { Method } from './calls.js';
import { COPIES, MADE, macIn } from './mac.js';
import type { Script } from './mac.js';
import { entered, listening, PRD, projectAt, raised, scanned, served, signedIn, told } from './server.js';
import type { Served } from './server.js';

/** 조직 하나를 혼자 관리하는 사람이에요. */
interface Party {
  Cookie: string;
  person: string;
  organization: string;
  /** 그 조직의 프로젝트가 붙은 주소예요. */
  at: string;
}

const REASON = '비용이 늘었어요';
/** 사람이 화면으로 확인해야 합칠 수 있는 PRD예요. */
const SEEN: Prd = {
  ...PRD,
  rules: [...PRD.rules, { id: 'near-photo', text: '버튼이 사진 옆에 보여요.', check: 'screen' }],
};
/** 원격의 값과 지표를 읽어 주는 Mac이에요. */
const SIGNALS: Script = {
  'flags.read': () => ({ hello: 'on' }),
  'metrics.read': ({ keys }) => Object.fromEntries(keys.map((key) => [key, { '7일 횟수': 12 }])),
};

let on: Served;
let url: string;
let admin: INestApplication;
let operator: string;
let minji: Party;

beforeEach(async () => {
  on = await served();
  url = await listening(on);
  admin = await preparedAdmin(on.settings, on.app);
  operator = (await entered(admin, 'operator')).Cookie!;
  const Cookie = await signedIn(on, 'minji');
  const { body } = await request(on.server).get('/api/directory').set({ Cookie }).expect(200);
  minji = { Cookie, person: on.person, organization: body.organizations[0].id, at: on.at };
});
afterEach(async () => {
  await admin.close();
  await on.close();
});

const ask = ({ Cookie }: Party, method: Method, address: string, body?: object): request.Test =>
  request(on.server)[method](address).set({ Cookie }).send(body);

const read = async <Body>(by: Party, path: string): Promise<Body> =>
  (await ask(by, 'get', by.at + path).expect(200)).body as Body;

const until = (by: Party, path: string, shape: object): Promise<void> =>
  vi.waitFor(async () => expect(await read(by, path)).toMatchObject(shape), { timeout: 5000 });

const operate = (method: Method, address: string, body?: object): request.Test =>
  request(admin.getHttpServer())
    [method](address)
    .set({ Cookie: operator, Origin: on.settings.admin.url })
    .send(body);

/** 운영자가 모두에게, 적었으면 그 조직에만 끄거나 켜요. */
const set = (id: SwitchId, isOn: boolean | null, organization?: string): request.Test => {
  const address = `/api/switches/${id}${organization ? `/organizations/${organization}` : ''}`;
  return operate('put', address, { isOn, reason: REASON }).expect(200);
};

/** 따로 만든 조직을 혼자 관리하는 하린이에요. */
async function harin(): Promise<Party> {
  const Cookie = await signedIn(on, 'harin');
  const by = { Cookie, person: '', organization: '', at: '' };
  by.person = (await ask(by, 'get', '/api/session').expect(200)).body.me.id;
  const { body } = await ask(by, 'post', '/api/organizations', { name: '작업실' }).expect(201);
  const at = on.register('Room', { person: by.person, workspace: body.workspace });
  return { ...by, organization: body.id, at };
}

const confirm = (by: Party, task: string): request.Test =>
  ask(by, 'post', `${by.at}/api/tasks/${task}/votes`, { approve: true });

const buildOf = (id: string): string => `/api/requests/${id}/build`;

/** 이 요청에서 할 수 있는 일마다 지금 할 수 없는 까닭이에요. */
async function actionsOf(by: Party, id: string): Promise<Partial<Record<StatusAction['kind'], string>>> {
  const groups = await read<StatusGroup[]>(by, '/api/requests/statuses');
  const { actions } = groups.flatMap(({ requests }) => requests).find((shown) => shown.id === id)!;
  return Object.fromEntries(actions.map(({ kind, blocked }) => [kind, blocked]));
}

/**
 * 기능마다 끄기 전에 준비한 뒤, 꺼 둔 동안 까닭을 알리며 하지 않는지와 다시 켜면 하는지를 봐요.
 *
 * 기능을 더하면 여기에도 더해야 컴파일돼요.
 */
const CASES: Record<
  SwitchId,
  () => Promise<{ refuses: (off: string) => Promise<void>; works: () => Promise<void> }>
> = {
  build: async () => {
    const mac = macIn(on, url, { script: { ...COPIES, 'build.build': () => MADE } });
    mac.on();
    await raised(on, { id: 'cards', prd: SEEN });
    await confirm(minji, 'cards').expect(201);
    await until(minji, buildOf('cards'), { state: 'built' });
    await raised(on);
    const { head } = await read<{ head: string }>(minji, buildOf('cards'));
    const start = (): request.Test => ask(minji, 'post', minji.at + buildOf('share'));
    const merge = (): request.Test => ask(minji, 'post', `${minji.at}${buildOf('cards')}/merge`, { head });
    return {
      refuses: async (off) => {
        await confirm(minji, 'share').expect(201);
        expect(await read(minji, buildOf('share'))).toMatchObject({ state: 'ready' });
        for (const [id, kind, act] of [
          ['share', 'build', start],
          ['cards', 'merge', merge],
        ] as const) {
          expect(await actionsOf(minji, id)).toMatchObject({ [kind]: off });
          expect((await act().expect(409)).body.message).toBe(off);
          const [task] = await read<TaskResponse[]>(minji, `/api/tasks?requestId=${id}`);
          expect(task).toMatchObject({ kind, blocked: off });
          expect((await confirm(minji, task.id).expect(409)).body.message).toBe(off);
        }
        expect(mac.given.filter(({ kind }) => kind === 'build.build')).toHaveLength(1);
      },
      works: async () => {
        expect((await actionsOf(minji, 'share')).build).toBeUndefined();
        await merge().expect(201);
        await start().expect(201);
        for (const id of ['cards', 'share']) await until(minji, buildOf(id), { state: 'merged' });
      },
    };
  },

  codex: async () => {
    const mac = macIn(on, url, { script: { 'agent.offer': () => ({ efforts: [], models: [] }) } });
    mac.on();
    const choose = (agent: string): request.Test =>
      ask(minji, 'put', `${minji.at}/api/agent`, { job: 'chat', choice: { agent } });
    await vi.waitFor(() => choose('codex').expect(200));
    await raised(on);
    const chat = '/api/requests/share/chat';
    const say = (): request.Test =>
      ask(minji, 'post', `${minji.at}${chat}/messages`, { text: '링크로 보내요.' }).expect(201);
    return {
      refuses: async (off) => {
        const agents = [{ id: 'claude' }, { id: 'codex', blocked: off }];
        expect(await read(minji, '/api/agent')).toMatchObject({
          jobs: [{}, { id: 'chat', project: { choice: { agent: 'codex' } } }, {}, {}],
          agents,
        });
        await say();
        await until(minji, chat, { state: 'stopped', problem: off });
        await choose('claude').expect(200);
        expect((await choose('codex').expect(409)).body.message).toBe(off);
        expect(mac.given.map(({ kind }) => kind)).not.toContain('chat.reply');
      },
      works: async () => {
        await choose('codex').expect(200);
        await say();
        expect((await mac.take('chat.reply')).ask.agent).toBe('codex');
      },
    };
  },

  signals: async () => {
    const mac = macIn(on, url, { script: SIGNALS });
    mac.on();
    const uses = [{ file: 'Share.swift', line: 1 }];
    await scanned(on, minji.at, {
      ...FOUND,
      flags: [{ name: 'hello', key: 'hello', uses }],
      events: [{ name: 'photoSent', key: 'photo_sent', uses }],
    });
    const shown = async (): Promise<unknown[]> => [
      await read(minji, '/api/flags'),
      await read(minji, '/api/metrics'),
    ];
    return {
      refuses: async (off) => {
        expect(await shown()).toEqual([
          { flags: [{ key: 'hello', state: 'unknown' }], stale: [], notes: [off] },
          { events: [{ key: 'photo_sent', metrics: [] }], notes: [off] },
        ]);
        expect(mac.given).toEqual([]);
      },
      works: async () => {
        expect(await shown()).toEqual([
          { flags: [{ key: 'hello', state: 'on' }], stale: [], notes: [] },
          { events: [{ key: 'photo_sent', metrics: [{ label: '7일 횟수', value: 12 }] }], notes: [] },
        ]);
      },
    };
  },
};

describe('운영자가 끄고 켜는 기능', () => {
  it.each(Object.keys(CASES) as SwitchId[])(
    '끄면 까닭을 알리며 하지 않고, 다시 켜면 해요: %s',
    async (id) => {
      const { refuses, works } = await CASES[id]();
      await set(id, false);
      await refuses(SWITCHES[id].off);
      await set(id, true);
      await works();
    },
  );

  it('한 조직에만 끈 기능은 다른 조직에서 그대로 돼요', async () => {
    const other = await harin();
    await set('build', false, minji.organization);
    for (const [by, state] of [
      [minji, 'ready'],
      [other, 'building'],
    ] as const) {
      await raised(on, { by });
      await confirm(by, 'share').expect(201);
      expect(await read(by, buildOf('share'))).toMatchObject({ state });
    }
  });

  it('모두에게 꺼도 따로 켜 준 조직은 쓸 수 있어요', async () => {
    const other = await harin();
    const notes = async (by: Party): Promise<string[]> =>
      (await read<{ notes: string[] }>(by, '/api/flags')).notes;
    await set('signals', false);
    await set('signals', true, minji.organization);
    const { off } = SWITCHES.signals;
    expect([await notes(minji), await notes(other)]).toEqual([expect.not.arrayContaining([off]), [off]]);
    await set('signals', null, minji.organization);
    expect(await notes(minji)).toEqual([off]);
  });

  it('만드는 동안 꺼도 만들던 것은 마치고, 취소할 수 있어요', async () => {
    const mac = macIn(on, url, { script: COPIES });
    mac.on();
    for (const id of ['share', 'cards']) {
      await raised(on, { id });
      await confirm(minji, id).expect(201);
    }
    const made = await mac.take('build.build');
    await set('build', false);
    expect(await actionsOf(minji, 'share')).toHaveProperty('cancel', undefined);
    await mac.report(made.id, { end: { answer: MADE } });
    await until(minji, buildOf('share'), { state: 'merged' });

    const waited = await mac.take('build.build', 2);
    expect(waited.ask.turn.request).toBe('cards');
    await ask(minji, 'delete', minji.at + buildOf('cards')).expect(200);
    await mac.report(waited.id, { end: { problem: '멈췄어요.' } });
    await until(minji, buildOf('cards'), { state: 'stopped' });
    expect(await actionsOf(minji, 'cards')).toMatchObject({ build: SWITCHES.build.off });
  });

  it('끄고 켜면 달라지는 조직의 열린 앱에만 바로 알려요', async () => {
    const other = await harin();
    const lives = await Promise.all(
      [minji, other].map(async ({ Cookie }) => told(await fetch(`${url}/api/live`, { headers: { Cookie } }))),
    );
    /** 여기까지 알려 온 것을 가르게 아이디어를 하나 올려요. */
    const marked = async ({ at, person }: Party, id: string): Promise<void> => {
      const ideas = (await projectAt(on, at)).get<IdeaRepository>(IdeaRepository);
      ideas.add({ id, label: id, body: id, author: person, createdAt: 0 });
    };
    const topics = async (live: (typeof lives)[number], count: number): Promise<unknown[]> => {
      const seen: unknown[] = [];
      while (seen.length < count) seen.push(((await live.next()).value as { topic: string }).topic);
      return seen;
    };
    const [mine, theirs] = lives;
    await marked(minji, 'a');
    await set('codex', false, minji.organization);
    expect(await topics(mine, 3)).toEqual(['idea', 'team', 'map']);
    // 같은 주제를 모아 보내는 시간이 지나야, 잘못 알린 것이 다음 아이디어보다 먼저 와요.
    await setTimeout(TOPIC_MILLISECONDS);
    await marked(other, 'a');
    await set('codex', false);
    expect(await topics(theirs, 3)).toEqual(['idea', 'team', 'map']);
    await marked(minji, 'b');
    expect(await topics(mine, 1)).toEqual(['idea']);
  });

  it('기능을 끄고 켠 일도 기록에 남아요', async () => {
    const { organization } = minji;
    await set('build', false);
    await set('build', true, organization);
    await set('build', null, organization);
    const { body } = await operate('get', '/api/audit').expect(200);
    const row = { operator: 'operator', action: 'switch.set', reason: REASON };
    expect(body).toMatchObject([
      { ...row, target: organization, label: 'AI 구현 · 민지네 · 전체 설정 따르기' },
      { ...row, target: organization, label: 'AI 구현 · 민지네 · 켬' },
      { ...row, target: 'build', label: 'AI 구현 · 전체 조직 · 끔' },
    ]);
  });

  it('무엇을 누구에게 켜 두었는지 운영자에게 알려요', async () => {
    const other = await harin();
    await set('codex', false);
    await set('codex', false, other.organization);
    await set('codex', true, minji.organization);
    const { body } = await operate('get', '/api/switches').expect(200);
    expect(body.map(({ id }: { id: string }) => id)).toEqual(Object.keys(SWITCHES));
    const { label, guide } = SWITCHES.signals;
    expect(body[2]).toEqual({ id: 'signals', label, guide, isOn: true, overrides: [] });
    expect(body[1]).toMatchObject({
      isOn: false,
      overrides: [
        { organization: { id: minji.organization, name: '민지네' }, isOn: true },
        { organization: { id: other.organization, name: '작업실' }, isOn: false },
      ],
    });
  });

  it('없는 기능이나 조직은 바꾸지 못하고, 까닭 없이도 바꾸지 못해요', async () => {
    const off = { isOn: false, reason: REASON };
    const { organization } = minji;
    for (const [address, body, status] of [
      ['none', off, 404],
      ['toString', off, 404],
      [`none/organizations/${organization}`, off, 404],
      ['build/organizations/none', off, 404],
      ['build', { ...off, reason: ' ' }, 400],
      ['build', { ...off, isOn: null }, 400],
      [`build/organizations/${organization}`, { reason: REASON }, 400],
    ] as const)
      expect([address, (await operate('put', `/api/switches/${address}`, body)).status]).toEqual([
        address,
        status,
      ]);
    await operate('get', '/api/audit').expect(200, []);
  });
});

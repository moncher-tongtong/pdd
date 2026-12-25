import { execFileSync, spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { text } from 'node:stream/consumers';
import { setTimeout } from 'node:timers/promises';
import { rolldown } from 'rolldown';
import { AGENTS } from '../features/agent/constants/agent.constant.js';
import type { News, Order } from './runner.js';
import type { Call, CallKind, CallReport, Calls, Turn, TurnReport } from './runner.contract.js';

const PROJECT = 'aaaaaaaa';
const REQUEST = '0123abcd';
const SESSION = '01234567-89ab-cdef-0123-456789abcdef';
const PATIENCE = { timeout: 10_000 };

/** 부른 것을 적어 두고, 검사는 `go` 파일이 생겨야 마쳐요. 스캐너는 `codemap`이 하라는 대로 해요. */
const mise = (env: object): string => `#!/bin/sh
echo "mise $1" >> "$HOME/calls"
case "$*" in
  *codemap*) for to; do :; done; export to; exec "$HOME/bin/codemap" ;;
  'env --json') echo '${JSON.stringify(env)}' ;;
  'run check') while [ ! -f "$HOME/go" ]; do sleep 0.05; done; mkdir -p shots; printf PNG > shots/on-top.png ;;
  'run --quiet structure') echo '{"nodes":[],"links":[],"tests":[]}' ;;
esac
`;
/** 진짜 git을 부르고 적어 둬요. */
const GIT = `#!/bin/sh
echo "git $1" >> "$HOME/calls"
PATH=\${PATH#*:}
exec git "$@"
`;
const WAITING = '#!/bin/sh\necho $$ > "$HOME/$(basename "$0")-pid"\nexec sleep 60\n';

const line = (event: object): string => `cat <<'E'\n${JSON.stringify(event)}\nE\n`;
const say = (content: string): string =>
  line({ type: 'assistant', message: { content: [{ type: 'text', text: content }] } });
const write = (delta: string): string =>
  line({
    type: 'stream_event',
    event: { type: 'content_block_delta', delta: { type: 'text_delta', text: delta } },
  });
const RESULT = { type: 'result', is_error: false, session_id: SESSION };

/** 러너가 부르는 서버예요. 진짜처럼, 하고 있다고 할 때까지 같은 일을 다시 시켜요. */
class FakeServer {
  readonly turns: (TurnReport & { token?: string; version?: string })[] = [];
  readonly scans: { path?: string; token?: string; body: string }[] = [];
  /** 일마다 받은 진행이에요. 두 번 온 것은 한 번만 적어요. */
  readonly told: Record<string, unknown[]> = {};
  readonly ends: Record<string, CallReport['end']> = {};
  /** `down`이면 받지도 못하고, `deaf`면 받고도 답하지 못해요. */
  line: 'up' | 'down' | 'deaf' = 'up';
  /** 정해 두면 이렇게만 답해요. */
  refusal?: (url: string, body: string) => { status: number; message: string } | undefined;
  readonly start: Call[] = [];
  readonly stop: string[] = [];
  readonly drop: Turn['drop'] = [];
  private readonly server = createServer((request, response) => void this.answer(request, response));

  async open(): Promise<string> {
    await once(this.server.listen(0, '127.0.0.1'), 'listening');
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  close(): void {
    this.server.close();
    this.hangUp();
  }

  /** 붙잡고 있던 것을 끊어서 바로 다시 묻게 해요. */
  hangUp(): void {
    this.server.closeAllConnections();
  }

  give<Kind extends CallKind>(kind: Kind, ask: Calls[Kind]['ask'], project = PROJECT): string {
    const id = `call-${this.start.length}`;
    this.start.push({ id, project, kind, ask });
    return id;
  }

  async end(id: string): Promise<CallReport['end']> {
    await vi.waitFor(() => expect(this.ends).toHaveProperty(id), PATIENCE);
    return this.ends[id];
  }

  async answered<Kind extends CallKind>(kind: Kind, ask: Calls[Kind]['ask']): Promise<unknown> {
    const end = await this.end(this.give(kind, ask));
    expect(end).toHaveProperty('answer');
    return (end as { answer: unknown }).answer;
  }

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (this.line === 'down') return void request.socket.destroy();
    const body = await text(request);
    const url = request.url!;
    const refused = this.refusal?.(url, body);
    if (refused) {
      response.writeHead(refused.status).end(JSON.stringify({ message: refused.message }));
      return;
    }
    const token = request.headers.authorization;
    if (url === '/runner/turns') {
      const report = JSON.parse(body) as TurnReport;
      this.turns.push({ ...report, token, version: request.headers['pdd-version'] as string });
      response.end(JSON.stringify(await this.turn(report)));
      return;
    }
    if (request.method === 'PUT') this.scans.push({ path: url, token, body });
    else this.receive(url.replace('/runner/calls/', ''), JSON.parse(body) as CallReport);
    if (this.line === 'deaf') return void request.socket.destroy();
    response.writeHead(204).end();
  }

  /** 할 일이 생길 때까지 잠깐 붙잡고 있어요. */
  private async turn({ projects, holding }: TurnReport): Promise<Turn> {
    const until = Date.now() + 1500;
    for (;;) {
      const turn = {
        start: this.start.filter(({ id }) => !holding.includes(id) && !(id in this.ends)),
        stop: this.stop.filter((id) => holding.includes(id)),
        drop: this.drop.filter(({ project, request }) =>
          projects.find(({ id }) => id === project)?.copies.includes(request),
        ),
      };
      if (turn.start.length || turn.stop.length || turn.drop.length || Date.now() > until) return turn;
      await setTimeout(10);
    }
  }

  private receive(id: string, { from, told, end }: CallReport): void {
    const known = (this.told[id] ??= []);
    expect(from).toBeLessThanOrEqual(known.length);
    known.push(...told.slice(known.length - from));
    if (end) this.ends[id] = end;
  }
}

describe('러너', () => {
  const built = mkdtempSync(join(tmpdir(), 'pdd-runner-'));
  const main = join(built, 'node', 'main.mjs');
  let home: string;
  let app: string;
  let copies: string;
  let server: FakeServer;
  let url: string;
  let child: ChildProcessWithoutNullStreams;
  let news: News[];

  beforeAll(async () => {
    // 내보낼 때처럼 한데 묶어서 돌려요.
    const bundle = await rolldown({ input: join(import.meta.dirname, 'main.ts'), platform: 'node' });
    await bundle.write({ dir: dirname(main), entryFileNames: '[name].mjs' });
    writeFileSync(join(built, 'package.json'), '{"type":"module","version":"9.9.9"}');
  });
  afterAll(() => rmSync(built, { recursive: true }));

  beforeEach(async () => {
    home = realpathSync(mkdtempSync(join(tmpdir(), 'pdd-mac-')));
    mkdirSync(join(home, 'bin'));
    install('mise', mise({ SHOTS: 'shots' }));
    install('git', GIT);
    install('codemap', WAITING);
    app = join(home, 'Shop');
    mkdirSync(app);
    git('init', '--quiet', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    commit('.gitignore', 'mise.local.toml\n.env\n');
    commit('product/map.json', '{"title":"맵"}');
    copies = join(home, 'copies');
    server = new FakeServer();
    url = await server.open();
    news = [];
    child = spawn(process.execPath, [main, '--copies', copies], {
      env: { ...process.env, HOME: home, PATH: `${join(home, 'bin')}:${process.env.PATH}` },
    });
    createInterface({ input: child.stdout }).on('line', (said) => news.push(JSON.parse(said) as News));
  });
  afterEach(async () => {
    if (child.exitCode === null) {
      child.kill('SIGKILL');
      await once(child, 'close');
    }
    server.close();
    rmSync(home, { recursive: true, maxRetries: 5 });
  });

  const git = (...args: string[]): string => execFileSync('git', args, { cwd: app, encoding: 'utf8' });
  const commit = (file: string, content: string): void => {
    mkdirSync(dirname(join(app, file)), { recursive: true });
    writeFileSync(join(app, file), content);
    git('add', file);
    git('commit', '--quiet', '-m', file);
  };
  const install = (name: string, script: string): void =>
    writeFileSync(join(home, 'bin', name), script, { mode: 0o755 });
  const order = (changed: Partial<Order> = {}): void => {
    const told: Order = { server: url, token: 'first', folders: { [PROJECT]: app }, ...changed };
    child.stdin.write(`${JSON.stringify(told)}\n`);
  };
  const go = (): void => writeFileSync(join(home, 'go'), '');
  /** 따로 묶어 띄운 명령이 적어 둔 pid예요. */
  const pidOf = (name: string): Promise<number> =>
    vi.waitFor(() => {
      const pid = Number(readFileSync(join(home, `${name}-pid`), 'utf8'));
      expect(pid).toBeGreaterThan(0);
      return pid;
    }, PATIENCE);
  const ended = (pid: number): Promise<void> =>
    vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow('ESRCH'), PATIENCE);
  const chat = (session?: string): Calls['chat.reply']['ask'] => ({
    agent: 'claude',
    options: { guides: [] },
    turn: {
      request: {
        id: REQUEST,
        label: '공유',
        idea: '사진을 보내요.',
      } as Calls['chat.reply']['ask']['turn']['request'],
      messages: [{ author: 'person', text: '친구요' }],
      left: [],
      policies: [],
      session,
    },
  });
  const idea = (): Calls['idea.write']['ask'] => ({
    agent: 'claude',
    options: { guides: [] },
    source: { label: '공유', body: '사진을 보내요.' },
    schema: {},
  });
  const prd = (): Calls['prd.write']['ask'] => ({
    agent: 'codex',
    options: { guides: [] },
    source: { ...chat().turn, lines: [], products: [], rules: [] },
    schema: {},
  });
  const build = (): Calls['build.build']['ask'] => ({
    agent: 'claude',
    options: { guides: [] },
    turn: {
      request: REQUEST,
      prd: {} as Calls['build.build']['ask']['turn']['prd'],
      policies: [],
      serverPlan: '',
    },
    schema: {},
  });
  const open = (): Promise<unknown> =>
    server.answered('workspace.open', {
      request: REQUEST,
      createdAt: 1,
      prd: { can: '보내요.' } as Calls['workspace.open']['ask']['prd'],
      agent: 'codex',
    });

  it('`look`은 고른 폴더의 앱 저장소를 찾거나 앱이 아닌 까닭을 알려요', () => {
    const look = (folder: string): unknown =>
      JSON.parse(execFileSync(process.execPath, [main, 'look', folder], { encoding: 'utf8' }));
    git('worktree', 'add', '--quiet', join(home, 'mine'));
    expect(look(app)).toEqual({ folder: app, name: 'Shop' });
    expect(look(join(home, 'mine'))).toEqual({ folder: app, name: 'Shop' });
    expect(look(home)).toEqual({
      problem: `Nod로 만드는 앱의 폴더가 아니에요. product/map.json이 없어요: ${home}`,
    });
    expect(look(join(home, '없음'))).toEqual({ problem: `폴더를 찾을 수 없어요: ${join(home, '없음')}` });
  });

  it('요청 하나를 사본에서 만들어 앱의 main에 합쳐요', async () => {
    order();
    expect(await open()).toEqual([]);
    const outcome = { summary: '만들었어요.' };
    install(
      'claude',
      `#!/bin/sh\ncat > /dev/null\necho made > Made.swift\n${line({ ...RESULT, structured_output: outcome })}`,
    );
    expect(await server.answered('build.build', build())).toEqual({ outcome, session: SESSION });
    const request = REQUEST;
    expect(await server.answered('workspace.restore', { request })).toEqual([]);
    expect(await server.answered('workspace.commit', { request, message: '--amend' })).toBe(null);
    go();
    const mapped = {
      definition: { title: '맵' },
      structure: { nodes: [], links: [], tests: [] },
      hosting: null,
    };
    expect(await server.answered('workspace.check', { request })).toEqual(mapped);
    const rules = ['on-top', 'rule-0a'];
    expect(await server.answered('workspace.unseen', { request, rules })).toEqual(['rule-0a']);
    const made = (await server.answered('workspace.made', { request })) as Calls['workspace.made']['answer'];
    expect(made.files.map(({ path }) => path)).toContain('Made.swift');
    expect(await server.answered('workspace.shot', { request, rule: 'on-top' })).toBe('UE5H');
    const { head: checked } = made.range;
    expect(await server.answered('workspace.map', { request, checked })).toEqual(mapped);
    expect(existsSync(join(app, 'Made.swift'))).toBe(false);
    expect(await server.answered('workspace.merge', { request, checked })).toBe(checked);
    expect(readFileSync(join(app, 'Made.swift'), 'utf8')).toBe('made\n');
    expect(server.turns.at(-1)).toMatchObject({
      token: 'Bearer first',
      version: '9.9.9',
      projects: [{ id: PROJECT, copies: [REQUEST] }],
    });
  });

  it.each(['claude', 'codex'] as const)('일마다 고른 모델과 적은 글을 %s에게 전해요', async (agent) => {
    install(agent, '#!/bin/sh\n{ echo "$*"; cat; } > "$HOME/heard"\n');
    order();
    await open();
    const asks = {
      'idea.write': idea(),
      // Codex의 대화는 app-server와 주고받아서 `codex-chat.agent.spec.ts`에서 봐요.
      ...(agent === 'claude' && { 'chat.reply': chat() }),
      'prd.write': prd(),
      'build.build': build(),
    };
    for (const [kind, ask] of Object.entries(asks)) {
      const options = { model: kind, effort: 'high', guides: [`${kind}에만 알려요.`] };
      await server.end(server.give(kind as CallKind, { ...ask, agent, options } as never));
      const heard = readFileSync(join(home, 'heard'), 'utf8');
      expect(heard).toMatch(agent === 'claude' ? `--model ${kind} --effort high` : `model="${kind}"`);
      expect(heard).toMatch(new RegExp(`${kind}에만 알려요\\.$`));
    }
  });

  it('에이전트마다 쓸 수 있는지 답해요', async () => {
    install('claude', '#!/bin/sh\nexit 1\n');
    install('codex', '#!/bin/sh\nexit 0\n');
    order();
    expect(await server.answered('agent.offer', { agent: 'claude' })).toMatchObject({
      blocked: expect.stringContaining('claude를 실행해 로그인해 주세요.'),
    });
    expect(await server.answered('agent.offer', { agent: 'codex' })).toEqual({ efforts: [], models: [] });
  });

  it('앱에 이어 둔 원격에서 플래그와 물은 이벤트의 지표를 읽어 답해요', async () => {
    const remote = createServer(({ url: asked }, response) => {
      const events = new URL(asked!, 'http://remote').searchParams.get('events');
      response.end(
        JSON.stringify(events ? { events: { [events]: { 횟수: 3 } } } : { flags: { photo: 'on' } }),
      );
    });
    await once(remote.listen(0, '127.0.0.1'), 'listening');
    const address = `http://127.0.0.1:${(remote.address() as AddressInfo).port}`;
    install('mise', mise({ PDD_FLAGS_URL: address, PDD_METRICS_URL: address }));
    order();
    expect(await server.answered('flags.read', {})).toEqual({ photo: 'on' });
    const keys = ['photo_sent', 'photo_saved'];
    expect(await server.answered('metrics.read', { keys })).toEqual({
      'photo_sent,photo_saved': { 횟수: 3 },
    });
    remote.close();
  });

  it('원격을 잇지 않은 앱이면 플래그와 지표가 없다고 답해요', async () => {
    order();
    expect(await server.answered('flags.read', {})).toBe(null);
    expect(await server.answered('metrics.read', { keys: ['photo_sent'] })).toBe(null);
  });

  it('모르는 모양의 요청은 실행하지 않고 까닭을 답해요', async () => {
    const path = join(home, 'written');
    const wrong: [string, unknown][] = [
      ['shell.run', { command: `touch ${path}` }],
      ['constructor', {}],
      ['agent.offer', { agent: 'toString' }],
      ['prd.write', { ...prd(), options: undefined }],
      ['prd.write', { ...prd(), options: { model: '--dangerously-skip-permissions', guides: [] } }],
      ['prd.write', { ...prd(), options: { effort: 'ultra', guides: [] } }],
      ['chat.reply', chat('')],
      ['chat.reply', chat('--dangerously-skip-permissions')],
      ['build.build', { ...build(), turn: { ...build().turn, request: '../../Shop' } }],
      ['build.build', { ...build(), turn: { ...build().turn, rework: { session: '-x', problem: '' } } }],
      ['workspace.check', { request: `--output=${path}` }],
      ['workspace.check', { request: `${REQUEST}\n` }],
      ['workspace.check', null],
      ['workspace.unseen', { request: REQUEST, rules: ['../../../secret'] }],
      ['workspace.shot', { request: REQUEST, rule: '../../../secret' }],
      ['workspace.open', { request: REQUEST, createdAt: 1, prd: {}, agent: 'codex', checked: 'main' }],
      ['workspace.open', { request: REQUEST, createdAt: '--global', prd: {}, agent: 'codex' }],
      ['workspace.map', { request: REQUEST, checked: `--output=${path}` }],
      ['workspace.merge', { request: REQUEST, checked: `--output=${path}` }],
      ['workspace.propose', { request: REQUEST, checked: 'main', text: { title: '정렬', body: '정렬해요' } }],
      ['workspace.merge', { request: REQUEST, checked: 'main' }],
      [
        'host.serve',
        {
          org: 'shop',
          app: 'app-0123456789abcdef',
          commit: 'a'.repeat(40),
          hosting: { size: 'x"\n[deploy]', memoryMb: 512, machines: 1, postgres: 'basic', smaller: [] },
        },
      ],
    ];
    const ids = wrong.map(([kind, ask]) => server.give(kind as 'flags.read', ask as Record<string, never>));
    order();
    for (const id of ids) {
      const { problem } = (await server.end(id)) as { problem: string };
      expect(problem).toMatch(/^연결한 Mac의 Nod가 오래돼서|^서버가 요청한 작업의 형식이 맞지 않아서/);
    }
    await pidOf('codemap');
    // 스캐너를 띄우고 앱의 저장소를 알아본 것 말고는 아무 명령도 부르지 않았어요.
    const calls = readFileSync(join(home, 'calls'), 'utf8').trim().split('\n');
    expect(new Set(calls)).toEqual(new Set(['mise exec', 'git config']));
    expect(readdirSync(home).toSorted()).toEqual(['Shop', 'bin', 'calls', 'codemap-pid']);
  });

  it('내 목록에 없는 프로젝트의 일은 하지 않아요', async () => {
    order();
    const other = server.give('workspace.check', { request: REQUEST }, 'bbbbbbbb');
    expect(await server.end(other)).toEqual({ problem: '이 Mac에 연결한 프로젝트가 아니에요.' });
    await server.answered('flags.read', {});
    order({ folders: {} });
    await vi.waitFor(() => expect(server.turns.at(-1)!.projects).toEqual([]), PATIENCE);
    expect(await server.end(server.give('flags.read', {}))).toHaveProperty('problem');
  });

  it('폴더의 이름이 될 수 없는 프로젝트는 잇지 않아요', async () => {
    order({ folders: { '../../outside': app, [PROJECT]: app } });
    const outside = server.give('flags.read', {}, '../../outside');
    expect(await server.end(outside)).toEqual({ problem: '이 Mac에 연결한 프로젝트가 아니에요.' });
    expect(server.turns.at(-1)!.projects.map(({ id }) => id)).toEqual([PROJECT]);
  });

  it('대화는 저장소에 올린 파일만 봐요', async () => {
    writeFileSync(join(app, 'mise.local.toml'), '[env]');
    writeFileSync(join(app, '.env'), 'SECRET=1');
    writeFileSync(join(app, '적던 것.swift'), '');
    const found = `$(ls -A | tr '\\n' ' ')`;
    install(
      'claude',
      `#!/bin/sh\ncat > /dev/null\necho '{"type":"result","is_error":false,"session_id":"s","result":"'"${found}"'"}'\n`,
    );
    order();
    const seen = async (): Promise<string[]> => {
      const { text: answer } = (await server.answered('chat.reply', chat())) as { text: string };
      return answer.trim().split(' ');
    };
    expect(await seen()).toEqual(['.git', '.gitignore', 'product']);
    commit('App.swift', 'app');
    expect(await seen()).toEqual(['.git', '.gitignore', 'App.swift', 'product']);
  });

  it.each(AGENTS)(
    '%s의 대화와 아이디어 정리, PRD는 모두 저장소에 올린 파일만 있는 사본에서 해요',
    async (agent) => {
      install(agent, '#!/bin/sh\npwd >> "$HOME/places"\nexit 1\n');
      order();
      const ids = [
        server.give('chat.reply', { ...chat(), agent }),
        server.give('idea.write', { ...idea(), agent }),
        server.give('prd.write', { ...prd(), agent }),
      ];
      for (const id of ids) await server.end(id);
      const copy = join(copies, PROJECT, 'main');
      expect(readFileSync(join(home, 'places'), 'utf8')).toBe(`${copy}\n`.repeat(ids.length));
    },
  );

  it('쓰고 있는 답은 지금까지 쓴 것을 처음부터 알려요', async () => {
    const script = `#!/bin/sh\ncat > /dev/null\n${write('좋아요.')}sleep 0.6\n${write(' 언제')}${write('요?')}sleep 0.6\n`;
    install('claude', `${script}${line({ ...RESULT, result: '좋아요. 언제요?' })}`);
    order();
    const answer = await server.answered('chat.reply', chat(SESSION));
    expect(answer).toEqual({ text: '좋아요. 언제요?', session: SESSION });
    const [told] = Object.values(server.told);
    expect(told[0]).toBe('좋아요.');
    expect(told.at(-1)).toBe('좋아요. 언제요?');
  });

  it('연결이 끊겨도 하던 일을 마치고 다시 이어서 알려요', async () => {
    order();
    await open();
    const wait = 'while [ ! -f "$HOME/go" ]; do sleep 0.05; done\n';
    install(
      'claude',
      `#!/bin/sh\ncat > /dev/null\n${say('하나')}${wait}${say('둘')}${say('셋')}${line(RESULT)}`,
    );
    server.line = 'deaf';
    const id = server.give('build.build', build());
    await vi.waitFor(() => expect(server.told[id]).toHaveLength(1), PATIENCE);
    server.line = 'down';
    go();
    await setTimeout(500);
    server.line = 'up';
    expect(await server.end(id)).toEqual({ answer: { session: SESSION } });
    expect(server.told[id]).toEqual(['하나', '둘', '셋'].map((said) => ({ kind: 'say', text: said })));
  });

  it('같은 사본의 일은 하나씩 하고, 다른 일은 함께 해요', async () => {
    order();
    await open();
    const checking = server.give('workspace.check', { request: REQUEST });
    const waiting = server.give('workspace.restore', { request: REQUEST });
    await server.answered('flags.read', {});
    await setTimeout(300);
    expect(server.ends).not.toHaveProperty(checking);
    expect(server.ends).not.toHaveProperty(waiting);
    go();
    expect(await server.end(waiting)).toEqual({ answer: [] });
    expect(server.ends).toHaveProperty(checking);
  });

  it.each<[string, string, () => string]>([
    ['Claude의 대화', 'claude', () => server.give('chat.reply', chat())],
    ['Claude의 아이디어 정리', 'claude', () => server.give('idea.write', idea())],
    ['Codex의 PRD', 'codex', () => server.give('prd.write', prd())],
  ])('%s, 멈추라고 하면 끈 뒤에 답하고 끌 때까지 하는 중이라고 알려요', async (_, command, give) => {
    install(command, WAITING);
    order();
    const id = give();
    const pid = await pidOf(command);
    expect(news).toEqual([{ working: 1 }]);
    server.stop.push(id);
    expect(await server.end(id)).toEqual({ problem: '서버에서 작업이 취소돼서 멈췄어요.' });
    expect(() => process.kill(pid, 0)).toThrow('ESRCH');
    await vi.waitFor(() => expect(news).toEqual([{ working: 1 }, { working: 0 }]), PATIENCE);
  });

  it('서버가 모르는 일이라고 하면 하던 일을 멈춰요', async () => {
    install(
      'claude',
      `#!/bin/sh\necho $$ > "$HOME/claude-pid"\ncat > /dev/null\n${write('네')}exec sleep 60\n`,
    );
    server.refusal = (path) =>
      path.startsWith('/runner/calls/') ? { status: 410, message: '모르는 일' } : undefined;
    order();
    server.give('chat.reply', chat());
    await ended(await pidOf('claude'));
  });

  it('합친 요청이라며 지우라고 해도 합치지 않은 것이 있는 사본은 두고 더 알리지 않아요', async () => {
    order();
    await open();
    const [request, message] = [REQUEST, '공유 만듦'];
    expect(await server.answered('workspace.commit', { request, message })).toBe(null);
    server.drop.push({ project: PROJECT, request });
    await vi.waitFor(() => expect(server.turns.at(-1)!.projects[0].copies).toEqual([]), PATIENCE);
    expect(await server.answered('workspace.restore', { request })).toEqual([]);
    expect(existsSync(join(copies, PROJECT, request, 'product/prd', `${request}.json`))).toBe(true);
    expect(git('log', '-1', '--format=%s', `request/${request}`)).toBe(`${message}\n`);
  });

  it('지우라고 한 사본과 그 브랜치만 지우고, 지우지 못한 사본은 더 알리지 않아요', async () => {
    order();
    await open();
    const other = 'ffffffff';
    const stuck = join(copies, PROJECT, other, 'stuck');
    mkdirSync(join(stuck, 'file'), { recursive: true });
    chmodSync(stuck, 0o500);
    const copiesTold = (): string[] => server.turns.at(-1)!.projects[0].copies;
    await vi.waitFor(() => expect(copiesTold()).toEqual([REQUEST, other]), PATIENCE);
    const removedAt = Date.now() / 1000;
    for (const request of [REQUEST, other]) server.drop.push({ project: PROJECT, request, removedAt });
    await vi.waitFor(() => expect(copiesTold()).toEqual([]), PATIENCE);
    await vi.waitFor(() => expect(git('branch', '--format=%(refname:short)')).toBe('main\n'), PATIENCE);
    expect(readdirSync(join(copies, PROJECT))).toEqual([other]);
    const asked = server.turns.length;
    await setTimeout(1500);
    expect(server.turns.length).toBeLessThanOrEqual(asked + 2);
    chmodSync(stuck, 0o700);
  });

  it('결과가 너무 커서 받지 않으면 그렇다고 답해요', async () => {
    order();
    await open();
    server.refusal = (path, body) =>
      path.startsWith('/runner/calls/') && body.includes('"range"')
        ? { status: 413, message: '너무 커요' }
        : undefined;
    const id = server.give('workspace.made', { request: REQUEST });
    expect(await server.end(id)).toEqual({ problem: '작업 결과가 너무 커서 서버로 보내지 못했어요.' });
  });

  it('스캐너가 보낸 것을 열쇠와 함께 서버에 넘기고, 주소에 열쇠가 없으면 받지 않아요', async () => {
    const put = (part: string, body: string): string =>
      `curl -s -o /dev/null -w '%{http_code}' -X PUT -H 'Content-Type: application/json' -d '${body}' "$to/api/${part}"`;
    install(
      'codemap',
      `#!/bin/sh\necho "$to" > "$HOME/to"\n${put('definition', '{"title":"맵"}')} && ${put('structure', '{"nodes":[]}')}\n${WAITING}`,
    );
    order();
    await vi.waitFor(() => expect(server.scans).toHaveLength(2), PATIENCE);
    expect(server.scans).toEqual([
      { path: `/runner/projects/${PROJECT}/definition`, token: 'Bearer first', body: '{"title":"맵"}' },
      { path: `/runner/projects/${PROJECT}/structure`, token: 'Bearer first', body: '{"nodes":[]}' },
    ]);
    const { origin } = new URL(readFileSync(join(home, 'to'), 'utf8').trim());
    const guessed = await fetch(`${origin}/guess/${PROJECT}/api/structure`, { method: 'PUT', body: '{}' });
    expect(guessed.status).toBe(404);
    expect(server.scans).toHaveLength(2);
  });

  it('서버가 맵을 받지 않는 동안 그 까닭을 프로젝트의 까닭으로 알려요', async () => {
    const put = `curl -s -o /dev/null -X PUT -d '{}' "$to/api/structure"`;
    install('codemap', `#!/bin/sh\necho "$to" > "$HOME/to"\n${put}\n${WAITING}`);
    server.refusal = (path) =>
      path.startsWith('/runner/projects/') ? { status: 413, message: '앱이 너무 커요.' } : undefined;
    order();
    const problem = (): string | undefined => server.turns.at(-1)?.projects[0].problem;
    await vi.waitFor(
      () => expect(problem()).toBe('기능 맵을 서버에 보내지 못했어요. 앱이 너무 커요.'),
      PATIENCE,
    );
    server.refusal = undefined;
    const to = readFileSync(join(home, 'to'), 'utf8').trim();
    await fetch(`${to}/api/structure`, { method: 'PUT', body: '{}' });
    await vi.waitFor(() => expect(problem()).toBeUndefined(), PATIENCE);
  });

  it('스캐너가 멈추거나 폴더가 없어지면 그 프로젝트의 까닭으로 알리고, 폴더가 없는 동안은 일하지 않아요', async () => {
    install('codemap', '#!/bin/sh\necho "코드를 읽지 못했어요" >&2\nexit 1\n');
    order();
    const problem = (): string | undefined => server.turns.at(-1)?.projects[0]?.problem;
    await vi.waitFor(
      () =>
        expect(problem()).toBe(
          '앱 코드 분석이 멈춰서 기능 맵을 업데이트하지 못하고 있어요. 코드를 읽지 못했어요',
        ),
      PATIENCE,
    );
    renameSync(app, `${app}-옮김`);
    const missing = '폴더가 없어졌어요. 옮겼으면 프로젝트의 설정에서 폴더를 다시 골라 주세요.';
    expect(await server.end(server.give('workspace.check', { request: REQUEST }))).toEqual({
      problem: missing,
    });
    expect(problem()).toBe(missing);
  });

  it('로그인이 풀리면 하던 일을 멈추고 알려요', async () => {
    install('claude', WAITING);
    order();
    server.give('chat.reply', chat());
    const running = [await pidOf('claude'), await pidOf('codemap')];
    server.refusal = () => ({ status: 401, message: '로그인해야 해요.' });
    server.hangUp();
    await vi.waitFor(() => expect(news).toContainEqual({ signedOut: true }), PATIENCE);
    for (const pid of running) await ended(pid);
    expect(news).toEqual([{ working: 1 }, { working: 0 }, { signedOut: true }]);
    const asked = server.turns.length;
    server.refusal = undefined;
    order({ token: 'second' });
    await vi.waitFor(() => expect(server.turns.length).toBeGreaterThan(asked), PATIENCE);
    expect(server.turns[asked]).toMatchObject({ token: 'Bearer second', holding: [] });
  });

  it('너무 오래된 Nod라고 하면 그 까닭을 알리고 꺼져요', async () => {
    server.refusal = () => ({ status: 426, message: 'Nod를 새로 받아요.' });
    order();
    expect(await once(child, 'close')).toEqual([0, null]);
    expect(news).toContainEqual({ outdated: 'Nod를 새로 받아요.' });
  });

  it('표준 입력이 닫히면 하던 일을 모두 멈추고 꺼져요', async () => {
    install('claude', WAITING);
    order();
    server.give('chat.reply', chat());
    const running = [await pidOf('claude'), await pidOf('codemap')];
    child.stdin.end();
    expect(await once(child, 'close')).toEqual([0, null]);
    for (const pid of running) await ended(pid);
  });
});

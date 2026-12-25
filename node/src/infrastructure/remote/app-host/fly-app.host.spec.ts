import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { json } from 'node:stream/consumers';
import { FIRST_HOSTING } from '../../../utils/server-plan.util.js';
import type { Hosting } from '../../../utils/server-plan.util.js';
import { FlyAppHost } from './fly-app.host.js';

const TOKEN = 'FlyV1 fm2_secret';
const APP = 'app-0123456789abcdef';

/** 부른 것을 적어 두고, 올리면 Fly.io에 새 이미지가 떠요. `Broken.ts`가 있으면 뜨다가 꺼져요. */
const MISE = `#!/bin/sh
echo "$*" >> "$CALLS"
case "$*" in
  'exec -- node --version') echo v24.24.0 ;;
  'exec -- node src/openapi.ts') cat api.json ;;
  *' deploy '*)
    [ "$FLY_ACCESS_TOKEN" = '${TOKEN}' ] || exit 1
    case "$*" in
      *' --image '*) for image; do :; done ;;
      *) image=$(git rev-parse HEAD) ;;
    esac
    curl -sS -X PUT "$FLY/machine" -d "{\\"image\\":\\"$image\\"}"
    [ -f Server/Broken.ts ] && [ "$image" = "$(git rev-parse HEAD)" ] && { echo '검사에 걸렸어요' >&2; exit 1; }
    exit 0 ;;
  *' scale count '*)
    [ "$FLY_ACCESS_TOKEN" = '${TOKEN}' ] || exit 1
    curl -sS -X PUT "$FLY/count" -d "$7" ;;
  *' mpg attach '*)
    [ "$FLY_ACCESS_TOKEN" = '${TOKEN}' ] || exit 1
    curl -sS -X PUT "$FLY/secret" ;;
  *' logs '*) echo 'SyntaxError: 서버의 로그' ;;
esac
`;

/** 앱 하나를 올리는 데 쓰는 만큼만 흉내 내는 Fly.io예요. */
class FakeFly {
  readonly apps: object[] = [];
  images: string[] = [];
  /** 만들어 달라고 한 Postgres예요. */
  readonly postgres: { name: string; plan: string }[] = [];
  /** 떠 있는 서버의 수예요. */
  machines = 1;
  /** 물을 때마다 하나씩 답하는 Postgres의 상태예요. 마지막 것은 계속 답해요. */
  states = ['ready'];
  secrets: { name: string }[] = [];
  status = 404;
  readonly server: Server = createServer((request, response) => void this.answer(request, response));

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const reply = (status: number, body: unknown = {}): void => {
      response.writeHead(status).end(JSON.stringify(body));
    };
    if (request.url === '/site') return reply(this.status);
    if (request.url === '/count') {
      this.machines = (await json(request)) as number;
      return reply(200);
    }
    if (request.url === '/secret') {
      this.secrets.push({ name: 'DATABASE_URL' });
      return reply(200);
    }
    if (request.method === 'PUT') {
      this.images.push(((await json(request)) as { image: string }).image);
      return reply(200);
    }
    if (request.headers.authorization !== `Bearer ${TOKEN}`) return reply(401);
    const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
    if (pathname.startsWith('/v1/postgres')) {
      if (request.method === 'POST')
        this.postgres.push((await json(request)) as { name: string; plan: string });
      const [status] = this.states;
      const made = this.postgres.map(({ name, plan }) => ({ id: 'pg1', name, plan, status }));
      if (pathname.endsWith('/pg1') && this.states.length > 1) this.states.shift();
      return reply(200, {
        data: request.method === 'GET' && !pathname.endsWith('/pg1') ? made : made.at(-1),
      });
    }
    if (request.method === 'POST') {
      this.apps.push((await json(request)) as object);
      return reply(201);
    }
    if (pathname === '/v1/apps') return reply(searchParams.get('org_slug') === 'shop' ? 200 : 404);
    if (!this.apps.length) return reply(404);
    if (pathname.endsWith('/secrets')) return reply(200, { secrets: this.secrets });
    if (!pathname.endsWith('/machines')) return reply(200);
    const machine = { config: { image: this.images.at(-1) } };
    reply(200, this.images.length ? Array.from({ length: this.machines }, () => machine) : []);
  }
}

describe('이은 Mac에서 올리는 Fly.io', () => {
  const { signal } = new AbortController();
  let home: string;
  let app: string;
  let fly: FakeFly;
  let host: FlyAppHost;
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: app, encoding: 'utf8' }).trim();
  const commit = (file: string, content = file): string => {
    mkdirSync(dirname(join(app, file)), { recursive: true });
    writeFileSync(join(app, file), content);
    git('add', file);
    git('commit', '--quiet', '-m', file);
    return git('rev-parse', 'HEAD');
  };
  const calls = (): string[] => readFileSync(join(home, 'calls'), 'utf8').trim().split('\n');
  const serve = (at: string, hosting: Partial<Hosting> = {}): Promise<string> =>
    host.serve({ org: 'shop', app: APP, commit: at, hosting: { ...FIRST_HOSTING, ...hosting } }, signal);

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), 'pdd-host-'));
    fly = new FakeFly();
    await once(fly.server.listen(0, '127.0.0.1'), 'listening');
    const url = `http://127.0.0.1:${(fly.server.address() as AddressInfo).port}`;
    writeFileSync(join(home, 'mise'), MISE, { mode: 0o755 });
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    vi.stubEnv('CALLS', join(home, 'calls'));
    vi.stubEnv('FLY', url);
    app = join(home, 'app');
    mkdirSync(app);
    git('init', '--quiet', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    commit('Server/package.json', '{"dependencies":{"pg":"8.23.1"}}');
    commit('Server/api.json', '{"paths":{}}');
    host = new FlyAppHost(
      app,
      join(home, 'copies/release'),
      join(home, 'keys'),
      url,
      () => `${url}/site`,
      0,
      0,
    );
    await host.connect({ org: 'shop', token: TOKEN });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fly.server.close();
    fly.server.closeAllConnections();
    rmSync(home, { recursive: true });
  });

  it('조직에 쓸 수 있는 토큰만 나만 읽을 수 있게 둬요', async () => {
    const file = join(home, 'keys/fly-token');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    await expect(host.connect({ org: 'shop', token: 'fm2' })).rejects.toThrow('토큰이 맞지 않아요');
    await expect(host.connect({ org: 'other', token: TOKEN })).rejects.toThrow('조직을 볼 수 없어요: other');
    expect(readFileSync(file, 'utf8')).toBe(TOKEN);
  });

  it('앱이 없으면 만들고, 그 커밋의 서버를 올린 뒤 규격을 앱 저장소에 남겨요', async () => {
    const at = commit('Server/main.ts');
    commit('Server/later.ts');
    expect(await serve(at)).toContain('/site');
    expect(fly.apps).toEqual([{ name: APP, org_slug: 'shop' }]);
    expect(fly.images).toEqual([at]);
    const recipe = join(home, 'copies/release/.build/server');
    expect(readFileSync(join(recipe, 'fly.toml'), 'utf8')).toContain(`app = "${APP}"`);
    expect(readFileSync(join(recipe, 'Dockerfile'), 'utf8')).toContain('FROM node:24.24.0-slim');
    expect(git('cat-file', 'blob', 'refs/nod/server-api')).toBe('{"paths":{}}');
    expect(calls().join('\n')).not.toContain(TOKEN);
    await serve(at);
    expect(fly.apps).toHaveLength(1);
  });

  it('Postgres를 앱마다 하나 만들어 다 뜬 뒤에 잇고, 다음부터는 그것을 그대로 써요', async () => {
    fly.states = ['creating', 'creating', 'ready'];
    const at = git('rev-parse', 'HEAD');
    await serve(at);
    await serve(at);
    expect(fly.postgres).toEqual([
      {
        name: APP,
        org_slug: 'shop',
        region: 'nrt',
        plan: 'dev-256',
        pg_major_version: '18',
        postgis_enabled: false,
      },
    ]);
    const attached = calls().filter((call) => call.includes(' mpg attach '));
    expect(attached).toHaveLength(1);
    expect(attached[0]).toContain(`mpg attach pg1 --app ${APP}`);
    expect(attached[0]).toContain('--hide-connection-string');
    expect(calls().findIndex((call) => call.includes(' mpg '))).toBeLessThan(
      calls().findIndex((call) => call.includes(' deploy ')),
    );
  });

  it('Postgres를 만들지 못하면 서버를 올리지 않고, 다시 배포하면 만들던 것을 써요', async () => {
    fly.states = ['failed'];
    const at = git('rev-parse', 'HEAD');
    await expect(serve(at)).rejects.toThrow('Postgres를 만들다 실패했어요');
    expect(fly.images).toEqual([]);
    fly.states = ['ready'];
    await serve(at);
    expect(fly.postgres).toHaveLength(1);
    expect(fly.images).toEqual([at]);
  });

  it('확정한 구성대로 서버와 Postgres를 띄우고, 수가 이미 맞으면 다시 맞추지 않아요', async () => {
    const at = git('rev-parse', 'HEAD');
    const hosting = { size: 'shared-cpu-2x', memoryMb: 1024, machines: 3, postgres: 'basic' };
    await serve(at, hosting);
    expect(fly.postgres).toMatchObject([{ plan: 'basic' }]);
    expect(fly.machines).toBe(3);
    const recipe = readFileSync(join(home, 'copies/release/.build/server/fly.toml'), 'utf8');
    expect(recipe).toContain('size = "shared-cpu-2x"\nmemory = "1024mb"');
    await serve(at, hosting);
    expect(calls().filter((call) => call.includes(' scale count '))).toHaveLength(1);
  });

  it('Postgres의 요금제가 확정한 것보다 작으면 올리기 전에 멈추고, 더 크면 그대로 써요', async () => {
    const at = git('rev-parse', 'HEAD');
    await serve(at);
    const bigger = { postgres: 'basic', smaller: ['dev-256'] };
    await expect(serve(at, bigger)).rejects.toThrow('대시보드에서 요금제를 basic 이상으로 올린 뒤');
    expect(fly.images).toEqual([at]);
    fly.postgres[0].plan = 'launch';
    await serve(at, bigger);
    expect(fly.images).toEqual([at, at]);
  });

  it('데이터를 파일에 저장하는 예전 서버는 올리지 않아요', async () => {
    const at = commit('Server/package.json', '{"dependencies":{"hono":"5.0.4"}}');
    await expect(serve(at)).rejects.toThrow('SQLite 파일에 저장해서 배포하면 데이터가 사라져요');
    expect(fly.apps).toEqual([]);
  });

  it('뜨지 않으면 로그와 함께 알리고 앞의 서버로 되돌려요', async () => {
    const good = git('rev-parse', 'HEAD');
    await serve(good);
    const broken = commit('Server/Broken.ts');
    await expect(serve(broken)).rejects.toThrow(
      /검사에 걸렸어요\nSyntaxError: 서버의 로그\n이전 버전의 서버로 되돌렸어요\.$/,
    );
    expect(fly.images).toEqual([good, broken, good]);
  });

  it('서버를 백업으로 되돌려 나간 것을 잊었어도, 떠 있는 것보다 오래된 서버로 바꾸지 않아요', async () => {
    const old = git('rev-parse', 'HEAD');
    const now = commit('Server/main.ts');
    await serve(now);
    expect(await serve(old)).toContain('/site');
    expect(fly.images).toEqual([now]);
    const next = commit('Server/next.ts');
    await serve(next);
    expect(fly.images).toEqual([now, next]);
  });

  it('올렸어도 답하지 않으면 배포하지 않은 것으로 봐요', async () => {
    fly.status = 502;
    await expect(serve(git('rev-parse', 'HEAD'))).rejects.toThrow('서버를 배포했지만 응답하지 않아요.');
    expect(existsSync(join(app, '.git/refs/nod/server-api'))).toBe(false);
  });

  it('서버의 규격과, 앞의 커밋 뒤로 서버가 바뀌었는지를 읽어요', async () => {
    const since = git('rev-parse', 'HEAD');
    const appOnly = commit('App.swift');
    expect(await host.inspect({ commit: appOnly, since }, signal)).toEqual({
      api: { paths: {} },
      changed: false,
      hosting: null,
    });
    const both = commit('Server/hosting.json', '{}');
    expect(await host.inspect({ commit: both, since }, signal)).toMatchObject({
      changed: true,
      hosting: '{}',
    });
    expect(await host.inspect({ commit: both }, signal)).toMatchObject({ changed: true });
    git('checkout', '--quiet', '-b', 'request/a');
    await expect(host.inspect({ commit: commit('Server/b.ts') }, signal)).rejects.toThrow(
      '배포할 커밋이 없어요',
    );
  });
});

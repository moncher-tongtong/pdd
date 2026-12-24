import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { json } from 'node:stream/consumers';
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
  *' logs '*) echo 'SyntaxError: 서버의 로그' ;;
esac
`;

/** 앱 하나를 올리는 데 쓰는 만큼만 흉내 내는 Fly.io예요. */
class FakeFly {
  readonly apps: object[] = [];
  images: string[] = [];
  status = 404;
  readonly server: Server = createServer((request, response) => void this.answer(request, response));

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const reply = (status: number, body: unknown = {}): void => {
      response.writeHead(status).end(JSON.stringify(body));
    };
    if (request.url === '/site') return reply(this.status);
    if (request.method === 'PUT') {
      this.images.push(((await json(request)) as { image: string }).image);
      return reply(200);
    }
    if (request.headers.authorization !== `Bearer ${TOKEN}`) return reply(401);
    if (request.method === 'POST') {
      this.apps.push((await json(request)) as object);
      return reply(201);
    }
    const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
    if (pathname === '/v1/apps') return reply(searchParams.get('org_slug') === 'shop' ? 200 : 404);
    if (!this.apps.length) return reply(404);
    if (!pathname.endsWith('/machines')) return reply(200);
    reply(200, this.images.length ? [{ config: { image: this.images.at(-1) } }] : []);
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
  const serve = (at: string): Promise<string> => host.serve({ org: 'shop', app: APP, commit: at }, signal);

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
    commit('Server/api.json', '{"paths":{}}');
    host = new FlyAppHost(app, join(home, 'copies/release'), join(home, 'keys'), url, () => `${url}/site`, 0);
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
    await expect(host.connect({ org: 'shop', token: 'fm2' })).rejects.toThrow('토큰을 받지 않았어요');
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

  it('뜨지 않으면 로그와 함께 알리고 앞의 서버로 되돌려요', async () => {
    const good = git('rev-parse', 'HEAD');
    await serve(good);
    const broken = commit('Server/Broken.ts');
    await expect(serve(broken)).rejects.toThrow(
      /검사에 걸렸어요\nSyntaxError: 서버의 로그\n앞의 서버로 되돌렸어요\.$/,
    );
    expect(fly.images).toEqual([good, broken, good]);
  });

  it('올렸어도 답하지 않으면 배포하지 않은 것으로 봐요', async () => {
    fly.status = 502;
    await expect(serve(git('rev-parse', 'HEAD'))).rejects.toThrow('서버를 올렸지만 답하지 않아요.');
    expect(existsSync(join(app, '.git/refs/nod/server-api'))).toBe(false);
  });

  it('서버의 규격과, 앞의 커밋 뒤로 서버가 바뀌었는지를 읽어요', async () => {
    const since = git('rev-parse', 'HEAD');
    const appOnly = commit('App.swift');
    expect(await host.inspect({ commit: appOnly, since }, signal)).toEqual({
      api: { paths: {} },
      changed: false,
    });
    const both = commit('Server/main.ts');
    expect(await host.inspect({ commit: both, since }, signal)).toMatchObject({ changed: true });
    expect(await host.inspect({ commit: both }, signal)).toMatchObject({ changed: true });
    git('checkout', '--quiet', '-b', 'request/a');
    await expect(host.inspect({ commit: commit('Server/b.ts') }, signal)).rejects.toThrow(
      '배포할 커밋이 없어요',
    );
  });
});

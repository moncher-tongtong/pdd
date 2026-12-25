import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { qa } from './qa.js';

const SIMULATOR = 'UDID';
const BUNDLE = 'com.example.shop';
const PLIST = JSON.stringify({ CFBundleIdentifier: BUNDLE, ServerURL: 'https://shop.example.com' });

/** 앱의 서버인 척해요. */
const SERVER = `
import http from 'node:http';
const server = http.createServer((request, response) => {
  if (request.url === '/broken') {
    console.error('표가 없어요');
    response.statusCode = 500;
  }
  if (request.url === '/die') process.exit(1);
  if (request.url === '/abort') process.abort();
  if (request.url === '/refuse') response.statusCode = 413;
  if (request.url === '/live') return void response.write('data: 1\\n\\n');
  if (request.url === '/headers') return void response.end(JSON.stringify(request.headers));
  if (request.url === '/host') return void response.end(server.address().address);
  response.end(request.url === '/data' ? process.env.DATABASE_FOLDER : '안녕');
});
server.listen(process.env.PORT, process.env.LISTEN_HOST, () => console.info('http://127.0.0.1:' + server.address().port));
`;

/** 시키는 대로 적어 두기만 해요. \`plutil\`은 Linux에 없어서 JSON으로 흉내 내요. */
const XCRUN = `#!/bin/sh
echo "$*" >> "$(dirname "$0")/../said"
case "$*" in
  *push*) cat >> "$(dirname "$0")/../said" ;;
  *settings*) sleep 0.5 ;;
esac
`;
const PLUTIL = `#!${process.execPath}
const fs = require('node:fs');
const [verb, key, kind, value] = process.argv.slice(2);
const path = process.argv.at(-1);
const plist = JSON.parse(fs.readFileSync(path, 'utf8'));
if (verb === '-extract') console.log(plist[key]);
else fs.writeFileSync(path, JSON.stringify({ ...plist, [key]: value }));
`;

/** xcodebuild인 척해요. 시험이 부를 주소를 적어 두고, 끝낼 때의 코드가 적히기를 기다려요. */
const XCODEBUILD = `
const fs = require('node:fs');
fs.writeFileSync('host.new', process.env.TEST_RUNNER_QA_HOST);
fs.renameSync('host.new', 'host');
setInterval(() => fs.existsSync('code') && process.exit(Number(fs.readFileSync('code', 'utf8'))), 20);
`;

/** 기본값인 1초는 컴퓨터가 바쁘면 모자라요. */
const until = (done: () => unknown): Promise<unknown> => vi.waitUntil(done, 30_000);

interface Answer {
  server?: string;
  serverAsUser?: string;
  text?: string;
  problem?: string;
}

describe('pdd qa', () => {
  let folder: string;
  let plist: string;
  let keychain: DatabaseSync;
  let running: Promise<number>;
  let complained: string[];

  const write = (path: string, text: string): string => {
    const file = join(folder, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return file;
  };
  const start = (...options: string[]): void => {
    running = qa([
      '--server',
      join(folder, 'Server'),
      '--derived-data',
      join(folder, 'DerivedData'),
      ...options,
      '--',
      process.execPath,
      '-e',
      `process.chdir(${JSON.stringify(folder)});${XCODEBUILD}`,
    ]);
  };
  const ask = async (path: string, body: object = {}): Promise<Answer> => {
    await until(() => existsSync(join(folder, 'host')));
    const host = readFileSync(join(folder, 'host'), 'utf8');
    const response = await fetch(`${host}/${path}`, { method: 'POST', body: JSON.stringify(body) });
    return (await response.json()) as Answer;
  };
  const fresh = async (): Promise<string> =>
    (await ask('fresh', { simulator: SIMULATOR, bundle: BUNDLE })).server!;
  const door = (): string => (JSON.parse(readFileSync(plist, 'utf8')) as { ServerURL: string }).ServerURL;
  const end = (code = 0): Promise<number> => {
    write('code', String(code));
    return running;
  };
  const said = (): string => readFileSync(join(folder, 'said'), 'utf8');

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'pdd-qa-spec-'));
    write('Server/test/serve.ts', SERVER);
    write('Server/package.json', '{ "type": "module" }');
    plist = write('DerivedData/Build/Products/Debug-iphonesimulator/Shop.app/Info.plist', PLIST);
    chmodSync(write('bin/xcrun', XCRUN), 0o755);
    chmodSync(write('bin/plutil', PLUTIL), 0o755);
    const devices = 'Library/Developer/CoreSimulator/Devices';
    const path = write(`${devices}/${SIMULATOR}/data/Library/Keychains/keychain-2-debug.db`, '');
    keychain = new DatabaseSync(path);
    for (const table of ['genp', 'inet', 'cert', 'keys']) {
      keychain.exec(`CREATE TABLE ${table} (agrp TEXT)`);
      keychain.exec(`INSERT INTO ${table} VALUES ('TEAM.${BUNDLE}'), ('TEAM.${BUNDLE}2'), ('apple')`);
    }
    vi.stubEnv('PATH', `${join(folder, 'bin')}:${process.env['PATH']}`);
    vi.stubEnv('HOME', folder);
    complained = [];
    vi.spyOn(console, 'error').mockImplementation((line: string) => void complained.push(line));
  });

  afterEach(async () => {
    await end();
    keychain.close();
    for (const signal of ['SIGINT', 'SIGTERM']) process.removeAllListeners(signal);
    vi.unstubAllEnvs();
  });

  it('시나리오마다 앱을 새로 깔고 빈 서버를 띄우고, 끝나면 앱을 고치기 전으로 되돌려요', async () => {
    start();
    const first = await fresh();
    expect(await (await fetch(`${door()}/data`)).text()).toBe('memory://');
    expect(await (await fetch(`${first}/`)).text()).toBe('안녕');
    expect(await (await fetch(`${first}/host`)).text()).toBe('127.0.0.1');
    expect(await ask('finish')).toEqual({});
    const second = await fresh();
    await ask('finish');
    await expect(fetch(first)).rejects.toThrow();
    expect((await fetch(second)).status).toBe(200);
    expect((await ask('story')).text).toBe('없음');
    expect(await end()).toBe(0);
    expect(readFileSync(plist, 'utf8')).toBe(PLIST);
    const app = dirname(plist);
    expect(said().split('\n').slice(1, 3)).toEqual([
      `simctl uninstall ${SIMULATOR} ${BUNDLE}`,
      `simctl install ${SIMULATOR} ${app}`,
    ]);
  });

  it('키체인에서는 이 앱이 넣은 것만 지워요', async () => {
    start();
    await fresh();
    for (const table of ['genp', 'inet', 'cert', 'keys'])
      expect(keychain.prepare(`SELECT agrp FROM ${table}`).all()).toEqual([
        { agrp: `TEAM.${BUNDLE}2` },
        { agrp: 'apple' },
      ]);
    await end();
  });

  it('앱을 지웠다 다시 깔아도 키체인에 넣은 것은 남아요', async () => {
    start();
    await fresh();
    keychain.exec(`INSERT INTO genp VALUES ('TEAM.${BUNDLE}')`);
    const before = said().length;
    expect(await ask('reinstall')).toEqual({});
    expect(said().slice(before).trim().split('\n')).toEqual([
      `simctl uninstall ${SIMULATOR} ${BUNDLE}`,
      `simctl install ${SIMULATOR} ${dirname(plist)}`,
    ]);
    expect(keychain.prepare('SELECT agrp FROM genp').all()).toContainEqual({ agrp: `TEAM.${BUNDLE}` });
    await end();
  });

  it('연결을 끊으면 앱만 서버에 닿지 못하고, 이어서 받던 것도 끊겨요', async () => {
    start();
    const server = await fresh();
    const live = (await fetch(`${door()}/live`)).body!.getReader();
    await live.read();
    await ask('network', { isOn: false });
    await expect(live.read()).rejects.toThrow();
    await expect(fetch(door())).rejects.toThrow();
    expect((await fetch(server)).status).toBe(200);
    await ask('network', { isOn: true });
    expect((await fetch(door())).status).toBe(200);
    expect(await ask('finish')).toEqual({});
    expect((await ask('story')).text).toBe('GET /live 200, GET / 200');
    await end();
  });

  it('앱과 같은 사람으로 부르면 앱이 보낸 머리글을 붙이고, 앱이 보낸 것으로 세지 않아요', async () => {
    start();
    const started = { simulator: SIMULATOR, bundle: BUNDLE };
    const { server, serverAsUser: user } = await ask('fresh', started);
    const heard = async (address?: string, headers = {}): Promise<Record<string, string>> =>
      (await (await fetch(`${address}/headers`, { headers })).json()) as Record<string, string>;
    expect((await heard(user)).message).toContain('아직 서버를 부르지 않아서');
    const signed = { 'device-key': 'A1', cookie: 'user=1', 'if-none-match': 'W/1', range: 'bytes=0-1' };
    await fetch(`${door()}/`, { method: 'POST', headers: signed, body: '안녕' });
    await fetch(`${door()}/`);
    await ask('network', { isOn: false });
    const asUser = await heard(user, { accept: 'text/plain', cookie: 'user=2' });
    expect(asUser).toMatchObject({ 'device-key': 'A1', cookie: 'user=1', accept: 'text/plain' });
    for (const name of ['content-length', 'content-type', 'if-none-match', 'range'])
      expect(asUser).not.toHaveProperty(name);
    expect(await heard(server)).not.toHaveProperty('device-key');
    expect((await ask('story')).text).toBe('POST / 200, GET / 200');
    const { serverAsUser: next } = await ask('fresh', started);
    await fetch(`${door()}/`);
    expect(await heard(next)).not.toHaveProperty('device-key');
    await end();
  });

  it('화면에 드러나지 않은 문제를 알려요', async () => {
    start();
    await fresh();
    await ask('network', { isOn: false });
    await ask('network', { isOn: true });
    expect((await ask('finish')).problem).toContain('앱이 서버를 부르지 않았어요');
    await fresh();
    await fetch(`${door()}/broken`);
    expect((await ask('finish')).problem).toBe('서버가 GET /broken에 500 코드로 답했어요.\n표가 없어요\n');
    for (const path of ['die', 'abort']) {
      await fresh();
      await expect(fetch(`${door()}/${path}`)).rejects.toThrow();
      await until(async () => (await ask('finish')).problem?.startsWith('서버가 꺼졌어요.'));
      expect((await ask('story')).text).toContain(`GET /${path} 답 없음\n서버가 꺼졌어요.`);
    }
    await end();
  });

  it('알림과 얼굴을 시뮬레이터에 보내요', async () => {
    start();
    await fresh();
    await ask('push', { payload: { aps: { alert: '새 글' } } });
    await ask('face', { isRight: false });
    expect(said()).toContain(`simctl push ${SIMULATOR} ${BUNDLE} -\n{"aps":{"alert":"새 글"}}`);
    expect(said()).toContain(`device simulate biometrics --failure --device ${SIMULATOR}`);
    await end();
  });

  it('앱이 부르는데 서버의 답을 받아 본 적이 없는 요청이 있으면 떨어져요', async () => {
    const responses = {};
    const paths = {
      '/books/{id}': { get: { operationId: 'getBook', responses } },
      '/books/recent': { get: { operationId: 'getRecent', responses } },
      '/broken': { get: { operationId: 'getBroken', responses } },
      '/unused': { get: { operationId: 'getUnused', responses } },
    };
    const api = write('openapi.json', JSON.stringify({ components: { schemas: {} }, paths }));
    write('App/Books.swift', 'try await api.getBook(id: 3)\napi.getRecent()\napi.getBroken()');
    start('--api', api, join(folder, 'App'));
    await fresh();
    await fetch(`${door()}/books/recent?page=1`);
    await fetch(`${door()}/broken`);
    await ask('finish');
    expect(await end()).toBe(1);
    expect(complained.slice(1)).toEqual(['  GET /books/{id}', '  GET /broken']);
  });

  it('시나리오가 떨어지면 그 코드로 끝나고 앱은 되돌려요', async () => {
    start('--api', '없는 파일');
    await fresh();
    expect(await end(65)).toBe(65);
    expect(readFileSync(plist, 'utf8')).toBe(PLIST);
  });

  it('시나리오를 시작하는 도중에 끊겨도 다 시작한 다음에 되돌려요', async () => {
    start();
    const starting = fresh().catch(() => {});
    await until(() => existsSync(join(folder, 'said')));
    await end(1);
    await starting;
    expect(readFileSync(plist, 'utf8')).toBe(PLIST);
    expect(said().match(/simctl install/g)).toHaveLength(2);
  });

  it('서버가 큰 본문을 다 읽지 않고 거절해도 같은 연결의 다음 요청이 막히지 않아요', async () => {
    start();
    await fresh();
    const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
    const send = (path: string, body = ''): Promise<number> =>
      new Promise((resolve, reject) => {
        const request = http.request(`${door()}${path}`, { method: 'POST', agent }, (response) => {
          response.resume().once('end', () => resolve(response.statusCode!));
        });
        request.once('error', reject).end(body);
      });
    expect(await send('/refuse', 'a'.repeat(3_000_000))).toBe(413);
    const before = Date.now();
    expect(await send('/')).toBe(200);
    expect(Date.now() - before).toBeLessThan(1_000);
    agent.destroy();
    await end();
  });

  it('돌린 시나리오가 없으면 떨어져요', async () => {
    start();
    expect(await end()).toBe(1);
    expect(complained.join()).toContain('돌린 시나리오가 없어요');
  });

  it('마지막 확인을 거치지 않은 시나리오가 있으면 떨어져요', async () => {
    start();
    await fresh();
    await fresh();
    await ask('finish');
    expect(await end()).toBe(1);
    expect(complained.join()).toContain('마지막 확인을 거치지 않은 시나리오가 1개');
  });

  it('앞의 테스트가 잰 커버리지에 더하고, 잰 때는 앞의 것으로 둬요', async () => {
    const profile = write('DerivedData/Build/ProfileData/UDID/Coverage.profdata', '앞에서 잰 것');
    const { mtimeMs } = statSync(profile);
    start();
    await fresh();
    writeFileSync(profile, '시나리오가 잰 것');
    await end();
    expect(said()).toMatch(new RegExp(`llvm-profdata merge \\S+0\\.profdata ${profile} -o ${profile}`));
    expect(statSync(profile).mtimeMs).toBeCloseTo(mtimeMs, -1);
  });
});

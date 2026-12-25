import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, verify } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { json } from 'node:stream/consumers';
import type { Submission, Upload } from '../../../features/release/interfaces/app-store.interface.js';
import { AppleAppStore } from './apple-app.store.js';

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const KEY = {
  issuer: '69a6de70-0000-47e3-e053-5b8c7c11a4d1',
  key: 'ABCDE12345',
  secret: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
};
const SUBMISSION: Submission = {
  app: '1',
  version: '1.1.0',
  build: '2026.1.1',
  notes: '더 좋아졌어요.',
  exempt: true,
};

/** 부른 것을 적어 두고, 빌드하면 받은 버전대로 보관본을 만들어요. */
const MISE = `#!/bin/sh
echo "mise $*" >> "$CALLS"
case "$*" in
  'env --json') echo "{\\"SDK\\":\\"$APP_SDK\\"}" ;;
  'tasks info archive') [ ! -f OldApp.swift ] ;;
  'run archive'*)
    if [ -f Broken.swift ]; then echo '빌드가 깨졌어요' >&2; exit 1; fi
    for setting; do case "$setting" in
      MARKETING_VERSION=*) version=\${setting#*=} ;;
      CURRENT_PROJECT_VERSION=*) build=\${setting#*=} ;;
      SERVER_URL=*) [ -f OwnServer.swift ] || SERVER=\${setting#*=} ;;
    esac; done
    contents="$4/Products/Applications/Shop.app"
    [ "$APP_SDK" = macosx ] && contents="$contents/Contents"
    mkdir -p "$contents"
    printf %s "$SERVER" > "$contents/Info.plist"
    cat > "$4/Info.plist" <<P
{"ApplicationProperties":{"CFBundleIdentifier":"$BUNDLE","CFBundleShortVersionString":"$version","CFBundleVersion":"$build","ApplicationPath":"Applications/Shop.app"}}
P
    ;;
esac
`;
const XCODEBUILD = `#!/bin/sh
echo "xcodebuild $*" >> "$CALLS"
`;

interface Row {
  type: string;
  id: string;
  attributes: Record<string, unknown>;
  relationships?: Record<string, { data: { type: string; id: string } }>;
}

/** 버전 하나를 심사에 내는 데 쓰는 만큼만 흉내 내는 App Store Connect예요. */
class FakeConnect {
  rows: Row[] = [];
  /** 바꾼 것을 `POST reviewSubmissions`처럼 적어요. */
  readonly wrote: string[] = [];
  failures = 0;
  readonly server: Server = createServer((request, response) => void this.answer(request, response));

  add(type: string, id: string, attributes: object, related: Record<string, [string, string]> = {}): void {
    const relationships = Object.fromEntries(
      Object.entries(related).map(([name, [kind, to]]) => [name, { data: { type: kind, id: to } }]),
    );
    this.rows.push({ type, id, attributes: { ...attributes }, relationships });
  }

  row(id: string): Row {
    return this.rows.find((row) => row.id === id)!;
  }

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const reply = (status: number, body: object): void => {
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    };
    if (!isSigned(request.headers.authorization ?? ''))
      return reply(401, { errors: [{ title: '열쇠가 달라요' }] });
    if (this.failures-- > 0) return reply(503, { errors: [] });
    const { pathname, searchParams } = new URL(request.url!, 'http://localhost');
    const [, , type, id, child] = pathname.split('/');
    if (request.method === 'GET') {
      if (child === 'build') return reply(200, { data: this.row(this.row(id).relationships!.build.data.id) });
      if (id && !child) return reply(200, { data: this.row(id) });
      const wanted = child === 'items' ? 'reviewSubmissionItems' : (child ?? type);
      const states = searchParams.get('filter[state]')?.split(',');
      const number = searchParams.get('filter[version]');
      const data = this.rows.filter(
        ({ type: kind, attributes }) =>
          kind === wanted &&
          (!states || states.includes(attributes.state as string)) &&
          (!number || attributes.version === number),
      );
      return reply(200, { data });
    }
    const { data } = (await json(request)) as { data: Row };
    this.wrote.push(`${request.method} ${type} ${JSON.stringify(data.attributes)}`);
    if (request.method === 'POST') {
      const row = { ...data, id: `${type}-${this.rows.length}` };
      this.rows.push(row);
      return reply(201, { data: row });
    }
    const row = this.row(id);
    Object.assign(row.attributes, data.attributes);
    row.relationships = { ...row.relationships, ...data.relationships };
    reply(200, { data: row });
  }
}

function isSigned(header: string): boolean {
  const [head, body, signature] = header.replace('Bearer ', '').split('.');
  if (!signature) return false;
  const { kid } = JSON.parse(Buffer.from(head, 'base64url').toString()) as { kid: string };
  const { iss, aud, iat, exp } = JSON.parse(Buffer.from(body, 'base64url').toString()) as Record<
    string,
    string
  >;
  return (
    kid === KEY.key &&
    iss === KEY.issuer &&
    aud === 'appstoreconnect-v1' &&
    Number(exp) - Number(iat) <= 1200 &&
    verify(
      'sha256',
      Buffer.from(`${head}.${body}`),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    )
  );
}

describe('이은 Mac의 App Store Connect', () => {
  const { signal } = new AbortController();
  let home: string;
  let app: string;
  let connect: FakeConnect;
  let store: AppleAppStore;
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: app, encoding: 'utf8' }).trim();
  const commit = (file: string): string => {
    writeFileSync(join(app, file), file);
    git('add', file);
    git('commit', '--quiet', '-m', file);
    return git('rev-parse', 'HEAD');
  };
  const calls = (): string[] => readFileSync(join(home, 'calls'), 'utf8').trim().split('\n');
  const uploading = (at: string): Upload => ({ app: '1', version: '1.1.0', build: '2026.1.1', commit: at });
  const upload = (at: string): Promise<void> => store.upload(uploading(at), signal);

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), 'pdd-store-'));
    writeFileSync(join(home, 'mise'), MISE, { mode: 0o755 });
    writeFileSync(join(home, 'xcodebuild'), XCODEBUILD, { mode: 0o755 });
    // `plutil`이 없는 CI에서도 돌게, 보관본에서 앱의 것만 꺼내요.
    writeFileSync(
      join(home, 'plutil'),
      '#!/bin/sh\nfor to; do :; done\n[ "$2" = ServerURL ] && exec cat "$to"\nsed \'s/^{"ApplicationProperties"://; s/}$//\' "$to"\n',
      { mode: 0o755 },
    );
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    vi.stubEnv('CALLS', join(home, 'calls'));
    vi.stubEnv('APP_SDK', 'iphonesimulator');
    vi.stubEnv('BUNDLE', 'com.example.shop');
    vi.stubEnv('SERVER', 'https://api.example.com');
    app = join(home, 'app');
    mkdirSync(app);
    git('init', '--quiet', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    connect = new FakeConnect();
    await once(connect.server.listen(0, '127.0.0.1'), 'listening');
    connect.add('apps', '1', { name: 'Shop', bundleId: 'com.example.shop' });
    connect.add('bundleIds', 'other', { identifier: 'com.example.shop.widget', seedId: 'WRONG' });
    connect.add('bundleIds', 'own', { identifier: 'com.example.shop', seedId: 'TEAM123456' });
    connect.add('appStoreVersions', 'old', {
      versionString: '1.0.0',
      appVersionState: 'READY_FOR_DISTRIBUTION',
    });
    const url = `http://127.0.0.1:${(connect.server.address() as AddressInfo).port}`;
    store = new AppleAppStore(app, join(home, 'copies/release'), join(home, 'keys/shop'), url);
    await store.connect(KEY);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    connect.server.close();
    connect.server.closeAllConnections();
    rmSync(home, { recursive: true });
  });

  it('쓸 수 있는 열쇠만 나만 읽을 수 있게 둬요', async () => {
    const file = join(home, 'keys/shop/AuthKey.p8');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    await expect(store.connect({ ...KEY, key: 'ZZZZZ99999' })).rejects.toThrow('열쇠가 달라요');
    await expect(store.connect({ ...KEY, secret: '열쇠' })).rejects.toThrow('키 파일이 아니에요.');
    expect(readFileSync(file, 'utf8')).toBe(KEY.secret);
    expect(await store.apps()).toEqual([{ id: '1', name: 'Shop' }]);
    rmSync(join(home, 'keys'), { recursive: true });
    await expect(store.apps()).rejects.toThrow('연결한 Mac에 App Store Connect 키가 없어요.');
  });

  it('잠깐 끊겨도 버전의 상태를 다시 물어서 읽어요', async () => {
    connect.failures = 1;
    expect(await store.versions('1')).toEqual([{ version: '1.0.0', state: 'READY_FOR_DISTRIBUTION' }]);
  });

  it('배포할 커밋만 열어 받은 버전으로 빌드하고 올려요', async () => {
    const wanted = commit('App.swift');
    commit('Later.swift');
    await upload(wanted);
    const copy = join(home, 'copies/release');
    expect(execFileSync('git', ['ls-files'], { cwd: copy, encoding: 'utf8' })).toBe('App.swift\n');
    const archive = calls().find((call) => call.startsWith('mise run archive'))!;
    expect(archive).toContain(
      'MARKETING_VERSION=1.1.0 CURRENT_PROJECT_VERSION=2026.1.1 DEVELOPMENT_TEAM=TEAM123456',
    );
    expect(calls().at(-1)).toContain('xcodebuild -exportArchive -archivePath .build/release.xcarchive');
    expect(readFileSync(join(copy, '.build/release.plist'), 'utf8')).toContain('<string>upload</string>');
  });

  it('이미 올린 빌드면 다시 빌드하지 않아요', async () => {
    connect.add('builds', 'b', { version: '2026.1.1', processingState: 'PROCESSING' });
    await upload(commit('App.swift'));
    expect(calls().some((call) => call.includes('archive'))).toBe(false);
  });

  it('서버를 백업으로 되돌려 올린 것을 잊었어도, 올린 것보다 오래된 앱은 올리지 않아요', async () => {
    const old = commit('App.swift');
    const now = commit('Now.swift');
    await upload(now);
    await expect(upload(old)).rejects.toThrow(
      '앱이 예전 버전으로 돌아가지 않게 이번에는 업로드하지 않았어요',
    );
    await upload(now);
    await upload(commit('Next.swift'));
    expect(calls().filter((call) => call.startsWith('xcodebuild'))).toHaveLength(3);
  });

  it('`main`에 없는 커밋과 다른 앱, 빌드하지 못한 앱은 올리지 않아요', async () => {
    commit('App.swift');
    git('checkout', '--quiet', '-b', 'request/a');
    await expect(upload(commit('Mine.swift'))).rejects.toThrow('배포할 커밋이 없어요');
    git('checkout', '--quiet', 'main');
    vi.stubEnv('BUNDLE', 'com.example.cafe');
    await expect(upload(git('rev-parse', 'HEAD'))).rejects.toThrow('저장소의 앱: com.example.cafe');
    await expect(upload(commit('Broken.swift'))).rejects.toThrow('앱을 빌드하지 못했어요.\n빌드가 깨졌어요');
    await expect(upload(commit('OldApp.swift'))).rejects.toThrow('0.0.4까지의 앱 고치기');
    expect(calls().some((call) => call.startsWith('xcodebuild'))).toBe(false);
  });

  it('올린 서버의 주소를 앱에 넣고, 개발용 주소가 든 앱은 올리지 않아요', async () => {
    vi.stubEnv('SERVER', 'http://127.0.0.1:8787');
    const server = 'https://app-0123456789abcdef.fly.dev';
    const at = commit('App.swift');
    await expect(upload(at)).rejects.toThrow('앱이 쓸 서버가 없어요');
    for (const sdk of ['iphonesimulator', 'macosx']) {
      vi.stubEnv('APP_SDK', sdk);
      await store.upload({ ...uploading(at), server }, signal);
    }
    await expect(store.upload({ ...uploading(commit('OwnServer.swift')), server }, signal)).rejects.toThrow(
      '0.0.4까지의 앱 고치기',
    );
    expect(calls().filter((call) => call.startsWith('xcodebuild'))).toHaveLength(2);
  });

  it('처리한 빌드를 새 버전에 붙여 심사에 내요', async () => {
    const submit = () => store.submit(SUBMISSION, signal);
    expect(await submit()).toBe('processing');
    connect.add('builds', 'b', {
      version: '2026.1.1',
      processingState: 'PROCESSING',
      usesNonExemptEncryption: null,
    });
    expect(await submit()).toBe('processing');
    expect(connect.wrote).toEqual([]);
    connect.row('b').attributes.processingState = 'VALID';
    connect.add('appStoreVersionLocalizations', 'ko', { locale: 'ko' });
    expect(await submit()).toBe('submitted');
    expect(connect.wrote).toEqual([
      'PATCH builds {"usesNonExemptEncryption":false}',
      'POST appStoreVersions {"platform":"IOS","versionString":"1.1.0"}',
      'PATCH appStoreVersions {"releaseType":"AFTER_APPROVAL"}',
      'PATCH appStoreVersionLocalizations {"whatsNew":"더 좋아졌어요."}',
      'POST reviewSubmissions {"platform":"IOS"}',
      'POST reviewSubmissionItems {}',
      'PATCH reviewSubmissions {"submitted":true}',
    ]);
  });

  it('첫 버전에는 새로운 기능을 적지 않고, 맥앱은 맥의 버전으로 내요', async () => {
    vi.stubEnv('APP_SDK', 'macosx');
    connect.rows = connect.rows.filter(({ id }) => id !== 'old');
    connect.add('builds', 'b', { version: '2026.1.1', processingState: 'VALID' });
    connect.add('appStoreVersionLocalizations', 'ko', { locale: 'ko' });
    expect(await store.submit(SUBMISSION, signal)).toBe('submitted');
    expect(connect.wrote).toContain('POST reviewSubmissions {"platform":"MAC_OS"}');
    expect(connect.wrote.some((wrote) => wrote.includes('whatsNew'))).toBe(false);
  });

  it('반려된 제출은 고쳤다고 알려서 같은 제출로 다시 내요', async () => {
    connect.add('builds', 'b', { version: '2026.1.1', processingState: 'VALID' });
    connect.add('appStoreVersions', 'v', { versionString: '1.1.0', appVersionState: 'REJECTED' });
    connect.add('reviewSubmissions', 's', { state: 'UNRESOLVED_ISSUES' });
    connect.add(
      'reviewSubmissionItems',
      'i',
      { state: 'REJECTED' },
      { appStoreVersion: ['appStoreVersions', 'v'] },
    );
    expect(await store.submit(SUBMISSION, signal)).toBe('submitted');
    expect(connect.wrote.slice(-2)).toEqual([
      'PATCH reviewSubmissionItems {"resolved":true}',
      'PATCH reviewSubmissions {"submitted":true}',
    ]);
  });

  it('사람이 준비하던 다른 심사 항목을 함께 내지 않아요', async () => {
    connect.add('builds', 'b', { version: '2026.1.1', processingState: 'VALID' });
    connect.add('reviewSubmissions', 's', { state: 'READY_FOR_REVIEW' });
    connect.add('reviewSubmissionItems', 'i', { state: 'READY_FOR_REVIEW' });
    await expect(store.submit(SUBMISSION, signal)).rejects.toThrow('다른 심사 항목이 있어요');
    expect(connect.wrote).not.toContain('PATCH reviewSubmissions {"submitted":true}');
  });

  it('이미 낸 것은 다시 내지 않고, 다른 빌드로 냈거나 Apple이 받지 않은 빌드면 알려요', async () => {
    connect.add('builds', 'b', { version: '2026.1.1', processingState: 'VALID' });
    connect.add('builds', 'other', { version: '7', processingState: 'VALID' });
    connect.add(
      'appStoreVersions',
      'v',
      { versionString: '1.1.0', appVersionState: 'WAITING_FOR_REVIEW' },
      { build: ['builds', 'b'] },
    );
    expect(await store.submit(SUBMISSION, signal)).toBe('submitted');
    connect.row('v').relationships!.build.data.id = 'other';
    await expect(store.submit(SUBMISSION, signal)).rejects.toThrow('다른 빌드로 이미 심사에 제출했어요');
    connect.row('b').attributes.processingState = 'INVALID';
    expect(await store.submit(SUBMISSION, signal)).toBe('broken');
    expect(connect.wrote).toEqual([]);
  });
});

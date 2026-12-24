import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { miseEnv } from './mise-env.js';

describe('앱 저장소의 환경 변수', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'pdd-env-')));
  beforeEach(() => vi.stubEnv('MISE_TRUSTED_CONFIG_PATHS', root));
  afterEach(() => vi.unstubAllEnvs());
  afterAll(() => rmSync(root, { recursive: true }));

  it('서버가 물려받은 다른 앱의 값이 아니라 그 앱이 적은 값을 읽고, 고치면 바로 바뀌어요', async () => {
    vi.stubEnv('PDD_FLAGS_URL', 'http://other.example');
    const write = (url: string): void =>
      writeFileSync(join(root, 'mise.local.toml'), `[env]\n${url && `PDD_FLAGS_URL = "${url}"`}`);
    write('http://one.example');
    expect((await miseEnv(root)).PDD_FLAGS_URL).toBe('http://one.example');
    write('');
    expect((await miseEnv(root)).PDD_FLAGS_URL).toBeUndefined();
  });
});

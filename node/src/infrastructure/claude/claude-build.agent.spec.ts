import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { ClaudeBuildAgent } from './claude-build.agent.js';

const RESULT = { type: 'result', is_error: false, session_id: 's', structured_output: { covered: [] } };

describe('Claude가 만드는 앱', () => {
  const { signal } = new AbortController();
  let folder: string;
  const received = (name: string): string => readFileSync(join(folder, name), 'utf8');

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'pdd-build-'));
    const script = `#!/bin/sh\necho "$@" > args\ncat > stdin\necho '${JSON.stringify(RESULT)}'\n`;
    writeFileSync(join(folder, 'claude'), script, { mode: 0o755 });
    vi.stubEnv('PATH', `${folder}${delimiter}${process.env.PATH}`);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true });
  });

  it('사본에서 PRD를 가리켜 시키고, 앱의 설정과 플러그인만 쓰게 해요', async () => {
    const built = await new ClaudeBuildAgent().build(
      { folder, requestId: 'a' },
      { type: 'object' },
      () => {},
      signal,
    );
    expect(built).toEqual({ outcome: { covered: [] }, session: 's' });
    expect(received('stdin')).toContain('product/prd/a.json');
    expect(received('args')).toContain('--setting-sources project');
    expect(received('args')).not.toContain('--resume');
  });

  it('검사와 사람이 정한 것은 고치지 못하고, 앱을 내보내지도 못하게 해요', async () => {
    await new ClaudeBuildAgent().build({ folder, requestId: 'a' }, {}, () => {}, signal);
    const [, denied] = /--disallowedTools (.*) --json-schema/.exec(received('args'))!;
    for (const rule of [
      'Edit(mise.toml)',
      'Edit(.swiftlint.yml)',
      'Edit(product/prd/**)',
      'Bash(mise run deploy *)',
    ]) {
      expect(denied).toContain(rule);
    }
  });

  it('검사에 걸리면 하던 자리에서 걸린 것을 고치게 해요', async () => {
    const rework = { session: 'before', problem: '테스트가 실패했어요' };
    await new ClaudeBuildAgent().build({ folder, requestId: 'a', rework }, {}, () => {}, signal);
    expect(received('args')).toContain('--resume before');
    expect(received('stdin')).toContain('테스트가 실패했어요');
  });
});

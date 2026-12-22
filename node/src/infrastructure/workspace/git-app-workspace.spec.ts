import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { FeatureRequest } from '../../features/feature-request/entities/feature-request.entity.js';
import { FileFeatureRequestRepository } from './file-feature-request.repository.js';
import { GitAppWorkspace } from './git-app-workspace.js';

const REQUEST: FeatureRequest = {
  id: 'abc',
  product: 'welcome',
  label: '공유',
  can: 'c',
  hypothesis: 'h',
  rules: ['하나', '둘'],
  createdAt: 1,
  step: 'implement',
  status: 'running',
  reworks: 0,
};

/** Claude는 기능 파일을 하나 만들고, mise는 qa에서 규칙 하나의 화면만 남겨요. */
const CLAUDE = `#!/bin/sh
case "$*" in
  plugin*) ;;
  *dontAsk*) echo '{"structured_output":{"verdicts":[{"passed":true,"note":"n"},{"passed":true,"note":"n"}]}}' ;;
  *) echo made > Feature.swift; echo '{"structured_output":{}}' ;;
esac
`;
const MISE = `#!/bin/sh
case "$*" in
  'run qa')
    mkdir -p .build/qa UITests
    echo test > UITests/Test.swift
    echo image > .build/qa/x.png
    echo '[{"attachments":[{"exportedFileName":"x.png","suggestedHumanReadableName":"rule-1_0_X.png"}]}]' \\
      > .build/qa/manifest.json ;;
  'run generate') ! grep -qs '<<<<' Feature.swift ;;
  'run deploy') echo "$RELEASE_NOTES" > ../deployed ;;
esac
`;

describe('앱 저장소의 사본', () => {
  const { signal } = new AbortController();
  const path = process.env.PATH;
  let app: string;
  let root: string;
  let workspace: GitAppWorkspace;
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: app, encoding: 'utf8' });
  const commit = (file: string, content: string): void => {
    writeFileSync(join(app, file), content);
    git('add', file);
    git('commit', '-m', file);
  };

  beforeEach(() => {
    const bin = mkdtempSync(join(tmpdir(), 'pdd-bin-'));
    for (const [name, script] of Object.entries({ claude: CLAUDE, mise: MISE })) {
      writeFileSync(join(bin, name), script);
      chmodSync(join(bin, name), 0o755);
    }
    process.env.PATH = `${bin}${delimiter}${path}`;
    app = mkdtempSync(join(tmpdir(), 'pdd-app-'));
    git('init', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    commit('.gitignore', '.build/\n');
    root = join(app, '.pdd/requests');
    new FileFeatureRequestRepository(root).save(REQUEST);
    workspace = new GitAppWorkspace(app, root);
  });
  afterEach(() => {
    process.env.PATH = path;
  });

  it('요청을 두어도 앱 저장소의 git에는 보이지 않아요', () => {
    expect(git('status', '--porcelain')).toBe('');
  });

  it('배포하기 전에는 앱의 main과 작업 폴더를 건드리지 않아요', async () => {
    await workspace.implement(REQUEST, signal);
    expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    expect(git('log', '--format=%s', 'request/abc')).toContain('공유 기능을 만듦');

    expect(await workspace.deploy(REQUEST, signal)).toEqual({ behind: false });
    expect(existsSync(join(app, 'Feature.swift'))).toBe(true);
    expect(readFileSync(join(root, 'abc/deployed'), 'utf8')).toBe('c\n');
  });

  it.each(['.build/\n', '.build/\nmise.local.toml\n'])(
    '이 컴퓨터에서만 쓰는 설정은 사본에서도 쓰지만 커밋하지 않아요 (.gitignore: %j)',
    async (ignored) => {
      commit('.gitignore', `${ignored}#\n`);
      writeFileSync(join(app, 'mise.local.toml'), '[env]');
      await workspace.implement(REQUEST, signal);
      expect(readFileSync(join(root, 'abc/app/mise.local.toml'), 'utf8')).toBe('[env]');
      expect(git('ls-tree', '--name-only', 'request/abc')).toBe('.gitignore\nFeature.swift\n');
    },
  );

  it('main과 충돌하면 준비를 건너뛰고 에이전트가 풀게 해요', async () => {
    await workspace.implement(REQUEST, signal);
    commit('Feature.swift', 'mine');
    await workspace.implement(REQUEST, signal);
    expect(git('show', 'request/abc:Feature.swift')).toBe('made\n');
    expect(await workspace.deploy(REQUEST, signal)).toEqual({ behind: false });
  });

  it('다른 브랜치를 보고 있으면 그대로 두고 main만 옮겨요', async () => {
    await workspace.implement(REQUEST, signal);
    git('switch', '-c', 'mine');
    await workspace.deploy(REQUEST, signal);
    expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    expect(git('ls-tree', '--name-only', 'main')).toContain('Feature.swift');
  });

  it('그 사이 main이 바뀌었으면 배포하지 않고, 다시 구현할 때 합쳐요', async () => {
    await workspace.implement(REQUEST, signal);
    commit('Other.swift', 'other');
    expect(await workspace.deploy(REQUEST, signal)).toEqual({ behind: true });
    expect(existsSync(join(root, 'abc/deployed'))).toBe(false);

    await workspace.implement(REQUEST, signal);
    expect(await workspace.deploy(REQUEST, signal)).toEqual({ behind: false });
  });

  it('에이전트가 통과라고 해도 확인한 화면이 없는 규칙은 걸려요', async () => {
    await workspace.implement(REQUEST, signal);
    const { problem } = await workspace.inspect(REQUEST, signal);
    expect(problem).toBe('둘: 확인한 화면이 없어요');
    expect(workspace.screenshot('abc', 0)?.toString()).toBe('image\n');
    expect(workspace.screenshot('abc', 1)).toBeUndefined();
  });

  it('지우면 사본과 브랜치가 남지 않아요', async () => {
    await workspace.implement(REQUEST, signal);
    await workspace.close(REQUEST);
    expect(git('worktree', 'list').trim().split('\n')).toHaveLength(1);
    expect(git('branch').trim()).toBe('* main');
  });

  it('멈추라고 하면 명령이 띄운 자식까지 끊어요', async () => {
    mkdirSync(join(root, 'abc/app'));
    const bin = process.env.PATH!.split(delimiter)[0];
    writeFileSync(join(bin, 'mise'), '#!/bin/sh\nsleep 30 & echo $! > ../child; wait\n');
    const abort = new AbortController();
    const checked = workspace.check(REQUEST, abort.signal);
    const child = await vi.waitFor(() => {
      const pid = Number(readFileSync(join(root, 'abc/child'), 'utf8'));
      expect(pid).toBeGreaterThan(0);
      return pid;
    });
    abort.abort();
    await expect(checked).rejects.toThrow('멈췄어요');
    await vi.waitFor(() => expect(() => process.kill(child, 0)).toThrow('ESRCH'));
  });
});

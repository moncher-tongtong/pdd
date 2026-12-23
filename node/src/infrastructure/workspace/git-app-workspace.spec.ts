import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { LOCKED_PATHS } from '../../features/request-build/constants/request-build.constant.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { GitAppWorkspace } from './git-app-workspace.js';

const PRD = { can: '사용자가 친구에게 사진을 보낼 수 있어요.' } as Prd;
const STRUCTURE = { nodes: [], links: [], tests: [] };

/** 부른 것을 적어 두고, `Broken.swift`가 있으면 검사에 걸려요. */
const TOOL = `#!/bin/sh
echo "$(basename "$0") $*" >> "$CALLS"
case "$*" in
  "exec -- sh -c"*) shift 4; TEST_DERIVED_DATA=dd sh -c "$@" ;;
  'run check') if [ -f Broken.swift ]; then echo '테스트가 실패했어요' >&2; exit 1; fi ;;
  'run --quiet structure') echo '${JSON.stringify(STRUCTURE)}' ;;
esac
`;

describe('앱 저장소의 사본', () => {
  const { signal } = new AbortController();
  let home: string;
  let app: string;
  let copy: string;
  let workspace: GitAppWorkspace;
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: app, encoding: 'utf8' });
  const commit = (file: string, content: string): void => {
    writeFileSync(join(app, file), content);
    git('add', file);
    git('commit', '-m', file);
  };
  /** 에이전트가 사본에 적은 것이에요. */
  const put = (file: string, content: string): void => {
    mkdirSync(dirname(join(copy, file)), { recursive: true });
    writeFileSync(join(copy, file), content);
  };
  /** 사본의 마지막 커밋까지 검사를 통과한 것으로 보고 합쳐요. */
  const merge = async (): Promise<boolean> =>
    workspace.merge('a', (await workspace.range('a', signal)).head, signal);
  const open = (prepare = async (): Promise<void> => {}): Promise<string> =>
    workspace.open('a', PRD, LOCKED_PATHS, prepare, signal);
  const calls = (): string => readFileSync(join(home, 'calls'), 'utf8');

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'pdd-build-'));
    writeFileSync(join(home, 'mise'), TOOL);
    chmodSync(join(home, 'mise'), 0o755);
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    vi.stubEnv('CALLS', join(home, 'calls'));
    app = join(home, 'app');
    mkdirSync(app);
    git('init', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    commit('.gitignore', '.build/\n');
    copy = join(home, 'builds/a');
    workspace = new GitAppWorkspace(app, join(home, 'builds'));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true });
  });

  it('확정한 PRD를 적은 사본에서 만들고, 앱의 main과 작업 폴더는 건드리지 않아요', async () => {
    expect(await open()).toBe(copy);
    expect(JSON.parse(readFileSync(join(copy, 'product/prd/a.json'), 'utf8'))).toEqual(PRD);
    writeFileSync(join(copy, 'Feature.swift'), 'made');
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('log', '--format=%s', workspace.branch('a'))).toBe('공유 만듦\n.gitignore\n');
    expect(git('status', '--porcelain')).toBe('');
    expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    expect(git('log', '--format=%s', 'main')).toBe('.gitignore\n');
  });

  it.each(['.build/\n', '.build/\nmise.local.toml\n'])(
    '이 컴퓨터에서만 쓰는 설정은 사본에서도 쓰지만 커밋하지 않아요 (.gitignore: %j)',
    async (ignored) => {
      commit('.gitignore', `${ignored}#\n`);
      writeFileSync(join(app, 'mise.local.toml'), '[env]');
      await open();
      await workspace.commit('a', '공유 만듦', signal);
      expect(readFileSync(join(copy, 'mise.local.toml'), 'utf8')).toBe('[env]');
      expect(git('ls-tree', '-r', '--name-only', workspace.branch('a'))).toBe(
        '.gitignore\nproduct/prd/a.json\n',
      );
    },
  );

  it('지우면 커밋하지 않은 것까지 사라지고 다음에는 main에서 새로 시작해요', async () => {
    await workspace.discard('a');
    await open();
    await workspace.commit('a', '공유 만듦', signal);
    writeFileSync(join(copy, 'Feature.swift'), 'half');
    await workspace.discard('a');
    expect(existsSync(copy)).toBe(false);
    await open();
    expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
    expect(git('log', '--format=%s', workspace.branch('a'))).toBe('.gitignore\n');
  });

  it('만들다 멈춘 것은 남겨 두고 그사이 바뀐 main을 합쳐 이어 가요', async () => {
    await open();
    writeFileSync(join(copy, 'Feature.swift'), 'half');
    commit('Other.swift', 'other');
    await open();
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('half');
    expect(existsSync(join(copy, 'Other.swift'))).toBe(true);
  });

  it('에이전트가 막은 자리에서 고치고 지우고 더한 것만 되돌리고, 서버가 넣은 것과 나머지는 그대로 둬요', async () => {
    commit('mise.toml', '[tools]');
    commit('.swiftformat', '--indent 4');
    const plugins = join(copy, '.claude/settings.json');
    await open(async () => {
      mkdirSync(join(copy, '.claude'));
      writeFileSync(plugins, '{}');
    });
    writeFileSync(plugins, '{"hooks":{}}');
    writeFileSync(join(copy, '.claude/한글.md'), '');
    writeFileSync(join(copy, 'mise.toml'), '[tasks.check]');
    rmSync(join(copy, '.swiftformat'));
    writeFileSync(join(copy, 'product/prd/b.json'), '{}');
    writeFileSync(join(copy, 'Feature.swift'), 'made');
    expect((await workspace.restore('a', LOCKED_PATHS, signal)).sort()).toEqual(
      ['.claude/settings.json', '.claude/한글.md', '.swiftformat', 'mise.toml', 'product/prd/b.json'].sort(),
    );
    expect(readFileSync(plugins, 'utf8')).toBe('{}');
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('diff', '--name-status', 'main', workspace.branch('a'))).toBe(
      'A\t.claude/settings.json\nA\tFeature.swift\nA\tproduct/prd/a.json\n',
    );
  });

  it('검사를 덮어쓰는 자리는 이름을 바꾸거나 git에서 숨겨도 되돌려요', async () => {
    await open();
    const added = [
      '.mise.local.toml',
      '.Mise.toml',
      '.config/mise/tasks/lint',
      'mise-tasks/lint',
      'Features/A/.swiftlint.yml',
      'Features/A/.gitignore',
    ];
    for (const file of added) put(file, '*');
    put('.gitignore', '*');
    put('.build/checkouts/Kit/.swiftlint.yml', '받은 것');
    expect((await workspace.restore('a', LOCKED_PATHS, signal)).sort()).toEqual(
      ['.gitignore', ...added].sort(),
    );
    expect(readFileSync(join(copy, '.gitignore'), 'utf8')).toBe('.build/\n');
    expect(existsSync(join(copy, '.build/checkouts/Kit/.swiftlint.yml'))).toBe(true);
  });

  it('되돌리기 전에 멈췄어도 이어서 만들 때는 막은 자리를 main의 것으로 맞춰요', async () => {
    commit('.swiftlint.yml', 'strict');
    commit('mise.toml', '[tools]');
    await open();
    put('mise.toml', '[tasks.check]');
    renameSync(join(copy, '.swiftlint.yml'), join(copy, 'Features.yml'));
    put('Features/A/.swiftlint.yml', 'strict');
    put('Feature.swift', 'half');
    commit('mise.toml', '[tools]\nnode = "24"');
    await open();
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('diff', '--name-status', '--no-renames', 'main', workspace.branch('a'))).toBe(
      'A\tFeature.swift\nA\tFeatures.yml\nA\tproduct/prd/a.json\n',
    );
  });

  it('main과 충돌하면 워크스페이스를 만들지 않고 에이전트가 풀게 두고, 푼 것을 커밋해요', async () => {
    await open();
    writeFileSync(join(copy, 'Feature.swift'), 'made');
    commit('Feature.swift', 'mine');
    const before = calls();
    await open();
    expect(calls().slice(before.length)).not.toContain('run generate');
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toContain('<<<<<<<');
    writeFileSync(join(copy, 'Feature.swift'), 'made');
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('merge-base', '--is-ancestor', 'main', workspace.branch('a'))).toBe('');
  });

  it('git에 없는 설정과 패키지는 에이전트가 고쳤어도 검사하기 전에 새로 갖춰요', async () => {
    writeFileSync(join(app, 'mise.local.toml'), '[env]');
    await open();
    put('mise.local.toml', '[tasks.check]');
    const before = calls();
    await workspace.check('a', signal);
    expect(readFileSync(join(copy, 'mise.local.toml'), 'utf8')).toBe('[env]');
    expect(calls().slice(before.length)).toMatch(/^mise exec -- npm ci\nmise run generate\nmise run check\n/);
    rmSync(join(app, 'mise.local.toml'));
    await workspace.check('a', signal);
    expect(existsSync(join(copy, 'mise.local.toml'))).toBe(false);
  });

  it('검사에 걸리면 까닭을, 통과하면 코드에서 읽은 구조를 돌려줘요', async () => {
    await open();
    expect(await workspace.check('a', signal)).toEqual(STRUCTURE);
    writeFileSync(join(copy, 'product/map.json'), '{"title":"맵"}');
    expect(await workspace.map('a', signal)).toEqual({ definition: { title: '맵' }, structure: STRUCTURE });
    writeFileSync(join(copy, 'Broken.swift'), '');
    expect(await workspace.check('a', signal)).toEqual({
      problem: '`mise run check`가 실패했어요.\n테스트가 실패했어요',
    });
  });

  describe('main에 합치기', () => {
    beforeEach(async () => {
      await open();
      writeFileSync(join(copy, 'Feature.swift'), 'made');
      await workspace.commit('a', '공유 만듦', signal);
      mkdirSync(join(copy, 'dd/Logs/Test/1.xcresult'), { recursive: true });
    });

    it('앱 폴더에 만든 것과 테스트 결과를 옮기고, 겹치지 않는 변경은 그대로 둬요', async () => {
      writeFileSync(join(app, 'note.txt'), '적던 것');
      expect(await merge()).toBe(true);
      expect(readFileSync(join(app, 'Feature.swift'), 'utf8')).toBe('made');
      expect(existsSync(join(app, 'dd/Logs/Test/1.xcresult'))).toBe(true);
      expect(readFileSync(join(app, 'note.txt'), 'utf8')).toBe('적던 것');
    });

    it('만드는 사이에 main이 바뀌었으면 합치지 않아요', async () => {
      commit('Other.swift', 'other');
      expect(await merge()).toBe(false);
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    });

    it('검사한 뒤에 사본이 바뀌었으면 합치지 않아요', async () => {
      const { head } = await workspace.range('a', signal);
      writeFileSync(join(copy, 'Feature.swift'), '검사하지 않은 것');
      await workspace.commit('a', '다시 만듦', signal);
      expect(await workspace.merge('a', head, signal)).toBe(false);
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    });

    it('커밋하지 않은 변경과 겹치면 그 변경을 지키고 까닭을 말해요', async () => {
      writeFileSync(join(app, 'Feature.swift'), '적던 것');
      await expect(merge()).rejects.toThrow('앱 폴더의 변경과 겹쳐서');
      expect(readFileSync(join(app, 'Feature.swift'), 'utf8')).toBe('적던 것');
    });

    it('앱 폴더에서 다른 브랜치를 보고 있으면 그 폴더는 두고 main만 옮겨요', async () => {
      git('switch', '--quiet', '-c', 'mine');
      expect(await merge()).toBe(true);
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
      expect(git('rev-parse', 'main')).toBe(git('rev-parse', workspace.branch('a')));
    });
  });

  it('합친 뒤에도 만들면서 바뀐 것만 파일마다 보여 줘요', async () => {
    commit('한글 이름.swift', '하나\n둘\n셋\n');
    commit('Old.swift', 'old\n');
    await open();
    rmSync(join(copy, 'Old.swift'));
    renameSync(join(copy, '한글 이름.swift'), join(copy, '새 이름.swift'));
    writeFileSync(join(copy, 'Image.png'), Buffer.from([0, 1, 2]));
    writeFileSync(join(copy, 'App.swift'), 'diff --git a/x b/x\n');
    await workspace.commit('a', '공유 만듦', signal);
    commit('Mine.swift', 'mine');
    await open();
    const range = await workspace.range('a', signal);
    mkdirSync(join(copy, 'dd/Logs/Test/1.xcresult'), { recursive: true });
    expect(await merge()).toBe(true);
    const changes = await workspace.changes(range);
    expect(changes.map(({ kind, was, path }) => [kind, was, path])).toEqual([
      ['added', undefined, 'App.swift'],
      ['added', undefined, 'Image.png'],
      ['deleted', undefined, 'Old.swift'],
      ['added', undefined, 'product/prd/a.json'],
      ['renamed', '한글 이름.swift', '새 이름.swift'],
    ]);
    expect(changes[0]).toMatchObject({ added: 1, removed: 0, patch: '@@ -0,0 +1 @@\n+diff --git a/x b/x' });
    expect(changes[1]).toMatchObject({ added: 0, patch: '' });
  });

  it('앱 폴더의 main에 커밋이 없으면 만들지 않고 알려요', async () => {
    rmSync(join(app, '.git'), { recursive: true });
    await expect(open()).rejects.toThrow('브랜치에 커밋이 있어야');
  });

  it('도구를 갖추지 못하면 무엇이 실패했는지 말해요', async () => {
    writeFileSync(join(home, 'mise'), '#!/bin/sh\necho 받지 못했어요 >&2; exit 1\n');
    await expect(open()).rejects.toThrow('명령이 실패했어요: mise trust\n받지 못했어요');
  });

  it('멈추라고 하면 명령이 띄운 자식까지 끊어요', async () => {
    await open();
    writeFileSync(join(home, 'mise'), `#!/bin/sh\nsleep 30 & echo $! > "${home}/child"; wait\n`);
    const abort = new AbortController();
    const checked = workspace.check('a', abort.signal);
    const child = await vi.waitFor(() => {
      const pid = Number(readFileSync(join(home, 'child'), 'utf8'));
      expect(pid).toBeGreaterThan(0);
      return pid;
    });
    abort.abort();
    await expect(checked).rejects.toThrow('abort');
    await vi.waitFor(() => expect(() => process.kill(child, 0)).toThrow('ESRCH'));
  });
});

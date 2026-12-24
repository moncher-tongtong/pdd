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

/** 부른 것을 적어 두고, `Broken.swift`가 있으면 프로젝트를 만들지 못하고 검사에도 걸려요. */
const TOOL = `#!/bin/sh
echo "$(basename "$0") $*" >> "$CALLS"
case "$*" in
  "exec -- sh -c"*) shift 4; TEST_DERIVED_DATA=dd TEST_RESULTS="$RESULTS" sh -c "$@" ;;
  'env --json') echo '{"LOCKED":"Project.swift  Server/test/**","SHOTS":"shots"}' ;;
  'run generate') if [ -f Broken.swift ]; then echo '빌드가 깨졌어요' >&2; exit 1; fi ;;
  'run check') if [ -f Failing.swift ]; then echo '테스트가 실패했어요' >&2; exit 1; fi ;;
  'tasks info structure') [ ! -f OldApp.swift ] ;;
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
    mkdirSync(dirname(join(app, file)), { recursive: true });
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
  const open = (prepare = async (): Promise<void> => {}): Promise<{ folder: string; clashed: string[] }> =>
    workspace.open('a', PRD, LOCKED_PATHS, prepare, signal);
  const calls = (): string => readFileSync(join(home, 'calls'), 'utf8');

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'pdd-build-'));
    writeFileSync(join(home, 'mise'), TOOL);
    chmodSync(join(home, 'mise'), 0o755);
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    vi.stubEnv('CALLS', join(home, 'calls'));
    vi.stubEnv('RESULTS', '');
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
    expect(await open()).toEqual({ folder: copy, clashed: [] });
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

  it('main과 부딪히면 어느 파일인지 알려 에이전트가 풀게 두고, 표시가 남으면 검사에서 걸려요', async () => {
    commit('Gone.swift', 'old');
    await open();
    put('README 한글.md', 'made');
    put('Gone.swift', 'made');
    git('rm', '--quiet', 'Gone.swift');
    git('commit', '--quiet', '-m', '지움');
    commit('README 한글.md', 'mine');
    const clashed = ['Gone.swift', 'README 한글.md'];
    expect((await open()).clashed.sort()).toEqual(clashed);
    put('Half.swift', '풀다 멈춤');
    expect((await open()).clashed.sort()).toEqual(clashed);
    expect(existsSync(join(copy, 'Half.swift'))).toBe(true);
    await workspace.commit('a', '공유 만듦', signal);
    expect(await workspace.check('a', signal)).toEqual({
      problem: '병합 충돌 표시가 남아 있어요.\nREADME 한글.md',
    });
    expect((await open()).clashed).toEqual(['README 한글.md']);
    put('README 한글.md', 'made');
    await workspace.commit('a', '공유 만듦', signal);
    expect((await open()).clashed).toEqual([]);
    expect(git('merge-base', '--is-ancestor', 'main', workspace.branch('a'))).toBe('');
  });

  it('맵이 main과 부딪힌 채로 멈춰 있어도 합칠 커밋에 적은 맵을 읽어요', async () => {
    commit('product/map.json', '{"title":"맵"}');
    await open();
    put('product/map.json', '{"title":"만든 맵"}');
    await workspace.commit('a', '공유 만듦', signal);
    commit('product/map.json', '{"title":"그사이 바뀐 맵"}');
    expect((await open()).clashed).toEqual(['product/map.json']);
    expect((await workspace.map('a', signal)).definition).toEqual({ title: '만든 맵' });
  });

  it('막은 자리에서만 부딪혔으면 main의 것으로 풀어서 합친 것까지 커밋해요', async () => {
    await open();
    put('mise.toml', '[tasks.check]');
    commit('mise.toml', '[tools]');
    expect((await open()).clashed).toEqual([]);
    expect(git('merge-base', '--is-ancestor', 'main', workspace.branch('a'))).toBe('');
    expect(git('show', `${workspace.branch('a')}:mise.toml`)).toBe('[tools]');
  });

  it('빨리 감기만 하게 한 git 설정과 앱의 커밋 훅이 있어도 만들던 것에 main을 합쳐요', async () => {
    commit('.githooks/pre-commit', '#!/bin/sh\n[ ! -f Half.swift ]\n');
    chmodSync(join(app, '.githooks/pre-commit'), 0o755);
    git('commit', '--quiet', '-am', '실행 권한');
    git('config', 'core.hooksPath', '.githooks');
    git('config', 'merge.ff', 'only');
    await open();
    put('Half.swift', 'half');
    commit('Other.swift', 'other');
    await open();
    expect(git('merge-base', '--is-ancestor', 'main', workspace.branch('a'))).toBe('');
  });

  it('충돌이 아닌 까닭으로 main을 합치지 못하면 그 까닭을 말해요', async () => {
    await open();
    put('Half.swift', 'half');
    git('checkout', '--quiet', '--orphan', 'other');
    git('commit', '--quiet', '-m', '처음부터 다시');
    git('branch', '-f', 'main', 'other');
    await expect(open()).rejects.toThrow('unrelated histories');
  });

  it('사본을 만들다 멈춰서 브랜치만 남았어도 다시 열어요', async () => {
    git('branch', workspace.branch('a'));
    expect((await open()).folder).toBe(copy);
  });

  it('git에 없는 설정은 에이전트가 고쳤어도 검사하기 전에 새로 갖춰요', async () => {
    writeFileSync(join(app, 'mise.local.toml'), '[env]');
    commit('product/map.json', '{}');
    await open();
    put('mise.local.toml', '[tasks.check]');
    const before = calls();
    await workspace.check('a', signal);
    expect(readFileSync(join(copy, 'mise.local.toml'), 'utf8')).toBe('[env]');
    expect(calls().slice(before.length)).toMatch(/^mise run generate\nmise run check\n/);
    rmSync(join(app, 'mise.local.toml'));
    await workspace.check('a', signal);
    expect(existsSync(join(copy, 'mise.local.toml'))).toBe(false);
  });

  it('검사에 걸리면 까닭을, 통과하면 제품 정의와 코드에서 읽은 구조를 돌려줘요', async () => {
    commit('product/map.json', '{"title":"맵"}');
    await open();
    expect(await workspace.check('a', signal)).toEqual({ definition: { title: '맵' }, structure: STRUCTURE });
    put('Failing.swift', '');
    expect(await workspace.check('a', signal)).toEqual({
      problem: '앱의 검사(`mise run check`)에 걸렸어요.\n테스트가 실패했어요',
    });
  });

  it('만들던 것이 깨져 있어도 열어서 이어 고치게 하고, 깨진 까닭은 검사에서 알려요', async () => {
    await open();
    put('Broken.swift', '');
    expect(await open()).toEqual({ folder: copy, clashed: [] });
    expect(await workspace.check('a', signal)).toEqual({
      problem: '앱의 검사(`mise run generate`)에 걸렸어요.\n빌드가 깨졌어요',
    });
  });

  it('앱이 막아 둔 경로와 화면의 이미지는 앱의 mise 설정이 정한 자리에서 읽어요', async () => {
    await open();
    put('shots/near-photo.png', 'png');
    expect(await workspace.locked()).toEqual(['Project.swift', 'Server/test/**']);
    expect(await workspace.unseen('a', ['near-photo', 'on-top'])).toEqual(['on-top']);
    expect(String(await workspace.shot('a', 'near-photo'))).toBe('png');
    expect(await workspace.shot('a', 'on-top')).toBeUndefined();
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

    it('결과를 여러 곳에 쌓는 앱이면 모두 옮겨요', async () => {
      vi.stubEnv('RESULTS', 'dd/Logs/Test .build/server.json');
      put('.build/server.json', '{}');
      expect(await merge()).toBe(true);
      expect(existsSync(join(app, 'dd/Logs/Test/1.xcresult'))).toBe(true);
      expect(readFileSync(join(app, '.build/server.json'), 'utf8')).toBe('{}');
    });

    it('만드는 사이에 main이 바뀌었으면 합치지 않아요', async () => {
      commit('Other.swift', 'other');
      expect(await merge()).toBe(false);
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    });

    it('이미 main에 들어간 것을 다시 합치라고 하면 합쳤다고 답해요', async () => {
      const { head } = await workspace.range('a', signal);
      expect(await workspace.merge('a', head, signal)).toBe(true);
      commit('Other.swift', 'other');
      expect(await workspace.merge('a', head, signal)).toBe(true);
      expect(git('log', '-1', '--format=%s', 'main')).toBe('Other.swift\n');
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

  it('구조를 읽지 못하는 예전 앱이면 만들기 전에 고치는 법을 알려요', async () => {
    commit('OldApp.swift', '');
    await expect(open()).rejects.toThrow('"0.0.4까지의 앱 고치기"');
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

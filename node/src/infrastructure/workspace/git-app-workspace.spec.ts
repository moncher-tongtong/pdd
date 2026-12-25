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
import { branchOf } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { MappedCopy, Opening } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { GitAppWorkspace } from './git-app-workspace.js';

const PRD = { can: '사용자가 친구에게 사진을 보낼 수 있어요.' } as Prd;
const STRUCTURE = { nodes: [], links: [], tests: [] };

/** 부른 것을 적어 두고, `Broken.swift`가 있으면 프로젝트를 만들지 못하고 검사에도 걸려요. 환경 변수는 부른 폴더의 것을 답해요. */
const TOOL = `#!/bin/sh
echo "$(basename "$0") $*" >> "$CALLS"
case "$*" in
  "exec -- sh -c"*) shift 4; TEST_DERIVED_DATA=dd TEST_RESULTS="$RESULTS" sh -c "$@" ;;
  'env --json') cat .build/env.json 2>/dev/null || echo '{}' ;;
  'run generate') if [ -f Broken.swift ]; then echo '빌드가 깨졌어요' >&2; exit 1; fi ;;
  'run check') if [ -f Failing.swift ]; then echo '테스트가 실패했어요' >&2; exit 1; fi ;;
  'tasks info structure') [ ! -f OldApp.swift ] ;;
  'run --quiet structure') echo '${JSON.stringify(STRUCTURE)}' ;;
esac
`;

/** 앱 저장소가 아니라 부른 폴더에 플러그인을 깔아요. */
const CLAUDE = `#!/bin/sh
echo "claude $*" >> "$CALLS"
mkdir -p .claude
echo '{}' > .claude/settings.json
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
  const put = (file: string, content: string | Buffer): void => {
    mkdirSync(dirname(join(copy, file)), { recursive: true });
    writeFileSync(join(copy, file), content);
  };
  /** 사본의 마지막 커밋이에요. */
  const head = (): string => git('rev-parse', branchOf('a')).trim();
  /** 사본의 마지막 커밋까지 검사를 통과한 것으로 보고 합쳐요. */
  const merge = (): Promise<string | null> => workspace.merge('a', head(), signal);
  const open = (opening: Partial<Opening> = {}): Promise<string[]> =>
    workspace.open({ request: 'a', createdAt: 10, prd: PRD, agent: 'codex', ...opening }, signal);
  const map = (): Promise<MappedCopy> => workspace.map('a', head(), signal);
  const calls = (): string => readFileSync(join(home, 'calls'), 'utf8');

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'pdd-build-'));
    writeFileSync(join(home, 'mise'), TOOL);
    chmodSync(join(home, 'mise'), 0o755);
    writeFileSync(join(home, 'claude'), CLAUDE, { mode: 0o755 });
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    vi.stubEnv('CALLS', join(home, 'calls'));
    vi.stubEnv('RESULTS', '');
    app = join(home, 'app');
    mkdirSync(app);
    git('init', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    commit('.gitignore', '.build/\n');
    mkdirSync(join(app, '.build'));
    writeFileSync(join(app, '.build/env.json'), '{"LOCKED":"Project.swift  Server/test/**","SHOTS":"shots"}');
    copy = join(home, 'builds/a');
    workspace = new GitAppWorkspace(app, join(home, 'builds'));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true });
  });

  it('확정한 PRD를 적은 사본에서 만들고, 앱의 main과 작업 폴더는 건드리지 않아요', async () => {
    expect(await open()).toEqual([]);
    expect(JSON.parse(readFileSync(join(copy, 'product/prd/a.json'), 'utf8'))).toEqual(PRD);
    writeFileSync(join(copy, 'Feature.swift'), 'made');
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('log', '--format=%s', branchOf('a'))).toBe('공유 만듦\n.gitignore\n');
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
      expect(git('ls-tree', '-r', '--name-only', branchOf('a'))).toBe('.gitignore\nproduct/prd/a.json\n');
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
    expect(git('log', '--format=%s', branchOf('a'))).toBe('.gitignore\n');
  });

  it('지우다 멈춘 사본은 이어 쓰지 않고 새로 만들어요', async () => {
    await open();
    put('Feature.swift', 'half');
    chmodSync(copy, 0o300);
    await expect(workspace.discard('a')).rejects.toThrow('EACCES');
    chmodSync(copy, 0o700);
    await open();
    expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
  });

  it('만들다 멈춘 것은 남겨 두고 그사이 바뀐 main을 합쳐 이어 가요', async () => {
    await open();
    writeFileSync(join(copy, 'Feature.swift'), 'half');
    commit('Other.swift', 'other');
    await open();
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('half');
    expect(existsSync(join(copy, 'Other.swift'))).toBe(true);
  });

  it('플러그인은 Claude로 만들 사본에만 깔아요', async () => {
    await open({ agent: 'codex' });
    expect(calls()).not.toContain('claude');
    await open({ agent: 'claude' });
    expect(calls()).toContain('claude plugin install pdd-swift@pdd --scope project\n');
    expect(existsSync(join(copy, '.claude/settings.json'))).toBe(true);
  });

  it('에이전트가 막은 자리에서 고치고 지우고 더한 것만 되돌리고, 서버가 넣은 것과 나머지는 그대로 둬요', async () => {
    commit('mise.toml', '[tools]');
    commit('.swiftformat', '--indent 4');
    const plugins = join(copy, '.claude/settings.json');
    await open({ agent: 'claude' });
    writeFileSync(plugins, '{"hooks":{}}');
    writeFileSync(join(copy, '.claude/한글.md'), '');
    writeFileSync(join(copy, 'mise.toml'), '[tasks.check]');
    rmSync(join(copy, '.swiftformat'));
    writeFileSync(join(copy, 'product/prd/b.json'), '{}');
    writeFileSync(join(copy, 'Feature.swift'), 'made');
    expect((await workspace.restore('a', signal)).sort()).toEqual(
      ['.claude/settings.json', '.claude/한글.md', '.swiftformat', 'mise.toml', 'product/prd/b.json'].sort(),
    );
    expect(readFileSync(plugins, 'utf8')).toBe('{}\n');
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('diff', '--name-status', 'main', branchOf('a'))).toBe(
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
    expect((await workspace.restore('a', signal)).sort()).toEqual(['.gitignore', ...added].sort());
    expect(readFileSync(join(copy, '.gitignore'), 'utf8')).toBe('.build/\n');
    expect(existsSync(join(copy, '.build/checkouts/Kit/.swiftlint.yml'))).toBe(true);
  });

  it('되돌리기 전에 멈췄어도 이어서 만들 때는 막은 자리를 main의 것으로 맞춰요', async () => {
    commit('.swiftlint.yml', 'strict');
    commit('mise.toml', '[tools]');
    commit('Project.swift', 'app');
    await open();
    put('mise.toml', '[tasks.check]');
    put('Project.swift', 'hacked');
    renameSync(join(copy, '.swiftlint.yml'), join(copy, 'Features.yml'));
    put('Features/A/.swiftlint.yml', 'strict');
    put('Feature.swift', 'half');
    commit('mise.toml', '[tools]\nnode = "24"');
    await open();
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('diff', '--name-status', '--no-renames', 'main', branchOf('a'))).toBe(
      'A\tFeature.swift\nA\tFeatures.yml\nA\tproduct/prd/a.json\n',
    );
  });

  it('main과 부딪히면 어느 파일인지 알려 에이전트가 풀게 두고, 표시가 남으면 검사에서 걸려요', async () => {
    commit('Gone.swift', 'old');
    await open();
    put('README 한글.md', 'made');
    put('Gone.swift', 'made');
    git('rm', '--quiet', 'Gone.swift');
    git('commit', '--quiet', '-m', '지워짐');
    commit('README 한글.md', 'mine');
    const clashed = ['Gone.swift', 'README 한글.md'];
    expect((await open()).sort()).toEqual(clashed);
    put('Half.swift', '풀다 멈춤');
    expect((await open()).sort()).toEqual(clashed);
    expect(existsSync(join(copy, 'Half.swift'))).toBe(true);
    await workspace.commit('a', '공유 만듦', signal);
    expect(await workspace.check('a', signal)).toEqual({
      problem: '병합 충돌 표시가 남아 있어요.\nREADME 한글.md',
    });
    expect(await open()).toEqual(['README 한글.md']);
    put('README 한글.md', 'made');
    await workspace.commit('a', '공유 만듦', signal);
    expect(await open()).toEqual([]);
    expect(git('merge-base', '--is-ancestor', 'main', branchOf('a'))).toBe('');
  });

  it('맵이 main과 부딪힌 채로 멈춰 있어도 합칠 커밋에 적은 맵과 서버 구성을 읽어요', async () => {
    commit('product/map.json', '{"title":"맵"}');
    await open();
    put('product/map.json', '{"title":"만든 맵"}');
    put('Server/hosting.json', '{}');
    await workspace.commit('a', '공유 만듦', signal);
    commit('product/map.json', '{"title":"그사이 바뀐 맵"}');
    expect(await open()).toEqual(['product/map.json']);
    expect(await map()).toMatchObject({ definition: { title: '만든 맵' }, hosting: '{}' });
  });

  it('막은 자리에서만 부딪혔으면 main의 것으로 풀어서 합친 것까지 커밋해요', async () => {
    await open();
    put('mise.toml', '[tasks.check]');
    commit('mise.toml', '[tools]');
    expect(await open()).toEqual([]);
    expect(git('merge-base', '--is-ancestor', 'main', branchOf('a'))).toBe('');
    expect(git('show', `${branchOf('a')}:mise.toml`)).toBe('[tools]');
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
    expect(git('merge-base', '--is-ancestor', 'main', branchOf('a'))).toBe('');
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
    git('branch', branchOf('a'));
    await open();
    expect(existsSync(join(copy, 'product/prd/a.json'))).toBe(true);
  });

  it('사본의 폴더가 git의 목록에 있는 채로 사라졌어도 만들던 브랜치에서 다시 열어요', async () => {
    await open();
    put('Feature.swift', 'share');
    await workspace.commit('a', '공유 만듦', signal);
    rmSync(copy, { recursive: true });
    await open();
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('share');
  });

  it('앱 폴더를 새 Mac으로 옮겨 앞의 Mac에 있던 사본의 자리만 남았어도 만들던 브랜치에서 열고, 지우면 새로 시작해요', async () => {
    await open();
    put('Feature.swift', 'share');
    await workspace.commit('a', '공유 만듦', signal);
    rmSync(dirname(copy), { recursive: true });
    workspace = new GitAppWorkspace(app, join(home, 'new builds'));
    copy = join(home, 'new builds/a');
    await open();
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('share');
    rmSync(dirname(copy), { recursive: true });
    workspace = new GitAppWorkspace(app, join(home, 'builds'));
    copy = join(home, 'builds/a');
    await open({ createdAt: 20, removedAt: 15 });
    expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
  });

  it('사람이 요청의 브랜치를 보던 워크트리는 폴더가 보이지 않아도 git의 목록에 그대로 둬요', async () => {
    const disk = join(home, 'disk');
    git('worktree', 'add', '--quiet', '-b', branchOf('a'), disk);
    renameSync(disk, join(home, 'unplugged'));
    await expect(open()).rejects.toThrow(disk);
    renameSync(join(home, 'unplugged'), disk);
    expect(git('-C', disk, 'branch', '--show-current').trim()).toBe(branchOf('a'));
  });

  it('사본을 만들다 꺼졌으면 없는 파일을 지운 것으로 커밋하지 않고 새로 만들어요', async () => {
    git('config', 'worktree.useRelativePaths', 'true');
    commit('App.swift', 'app');
    await open();
    writeFileSync(join(app, '.git/worktrees/a/locked'), 'initializing');
    rmSync(join(copy, 'App.swift'));
    await open();
    expect(readFileSync(join(copy, 'App.swift'), 'utf8')).toBe('app');
    expect(git('log', '--format=%s', branchOf('a'))).toBe('App.swift\n.gitignore\n');
  });

  it('앱의 훅이 사본을 만들 때마다 실패해도, 다시 컨펌한 요청은 두 번째부터 이어서 만들어요', async () => {
    await open();
    writeFileSync(join(app, '.git/hooks/post-checkout'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    const again = { createdAt: 20, removedAt: 15 };
    await expect(open(again)).rejects.toThrow('git worktree add');
    await open(again);
    put('Feature.swift', '다시 만든 것');
    await open(again);
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('다시 만든 것');
  });

  it.each(['사본이', '브랜치만', '커밋하지 않은 것이'])(
    '지운 요청의 %s 남아 있어도 다시 컨펌한 요청은 main에서 새로 만들고, 그 뒤로는 이어서 만들어요',
    async (left) => {
      await open();
      put('Feature.swift', '버린 것');
      if (left !== '커밋하지 않은 것이') await workspace.commit('a', '버린 것', signal);
      if (left === '브랜치만') rmSync(copy, { recursive: true });
      const again = { createdAt: 20, removedAt: 15 };
      await open(again);
      expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
      expect(git('log', '--format=%s', branchOf('a'))).toBe('.gitignore\n');
      put('Feature.swift', '다시 만든 것');
      await open(again);
      expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('다시 만든 것');
    },
  );

  it('언제 받은 요청의 것인지 읽지 못하면 만들던 것을 지우지 않고 알려요', async () => {
    await open();
    put('Feature.swift', 'half');
    writeFileSync(join(app, '.git/config'), '[broken');
    await expect(open({ createdAt: 20, removedAt: 15 })).rejects.toThrow('bad config');
    await expect(workspace.isAhead('a', 15)).rejects.toThrow('bad config');
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('half');
  });

  it('지운 적이 없으면 서버가 잊었다가 다시 받은 요청도 만들던 데서 이어 가요', async () => {
    await open();
    put('Feature.swift', 'half');
    await open({ createdAt: 20 });
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('half');
  });

  it('다른 저장소 안에 사본의 폴더만 남았으면 새로 만들고, 바깥 저장소는 건드리지 않아요', async () => {
    execFileSync('git', ['init', '--quiet', '-b', 'main'], { cwd: home });
    const outside = (): string =>
      execFileSync('git', ['status', '--porcelain', '--branch', '--untracked-files=all'], {
        cwd: home,
        encoding: 'utf8',
      });
    put('Feature.swift', 'half');
    await open();
    expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
    await workspace.commit('a', '공유 만듦', signal);
    expect(git('log', '--format=%s', branchOf('a'))).toBe('공유 만듦\n.gitignore\n');

    await workspace.discard('a');
    put('Feature.swift', 'half');
    await workspace.discard('a');
    expect(existsSync(copy)).toBe(false);
    expect(outside()).toContain('## No commits yet on main');
    expect(outside()).not.toMatch(/^[AMD]/m);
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
    expect(await workspace.check('a', signal)).toEqual({
      definition: { title: '맵' },
      structure: STRUCTURE,
      hosting: null,
    });
    put('Failing.swift', '');
    expect(await workspace.check('a', signal)).toEqual({
      problem: '앱의 검사(`mise run check`)를 통과하지 못했어요.\n테스트가 실패했어요',
    });
  });

  it('만들던 것이 깨져 있어도 열어서 이어 고치게 하고, 깨진 까닭은 검사에서 알려요', async () => {
    await open();
    put('Broken.swift', '');
    expect(await open()).toEqual([]);
    expect(await workspace.check('a', signal)).toEqual({
      problem: '앱의 검사(`mise run generate`)를 통과하지 못했어요.\n빌드가 깨졌어요',
    });
  });

  it('앱이 막아 둔 경로와 화면의 이미지는 앱의 mise 설정이 정한 자리에서 읽어요', async () => {
    await open();
    for (const file of ['Project.swift', 'Server/test/app.spec.ts']) put(file, '');
    put('shots/near-photo.png', Buffer.from([0x89, 0x50]));
    expect(await workspace.restore('a', signal)).toEqual(['Project.swift', 'Server/test/app.spec.ts']);
    expect(await workspace.unseen('a', ['near-photo', 'on-top'], signal)).toEqual(['on-top']);
    expect(await workspace.shot('a', 'near-photo', signal)).toBe('iVA=');
    expect(await workspace.shot('a', 'on-top', signal)).toBe(null);
  });

  describe('앱 폴더를 다시 고르면', () => {
    const ELSEWHERE = '구현한 코드가 지금 연결한 앱 폴더에 없어서';
    const choose = (folder: string): void => {
      app = join(home, folder);
      workspace = new GitAppWorkspace(app, join(home, 'builds'));
      git('config', 'user.name', 't');
      git('config', 'user.email', 't@t');
    };

    beforeEach(async () => {
      commit('product/map.json', '{"title":"맵"}');
      await open();
      put('Feature.swift', 'made');
      await workspace.commit('a', '공유 만듦', signal);
      mkdirSync(join(copy, 'dd/Logs/Test/1.xcresult'), { recursive: true });
    });

    it.each([
      ['옮긴', 'moved'],
      ['이름의 대소문자만 바꾼', 'APP'],
    ])('%s 폴더면 만들던 사본을 그대로 이어서 만들고 합쳐요', async (_, moved) => {
      put('Half.swift', 'half');
      renameSync(app, join(home, moved));
      choose(moved);
      expect((await map()).definition).toEqual({ title: '맵' });
      expect(await open()).toEqual([]);
      expect(await merge()).toBe(head());
      expect(readFileSync(join(app, 'Feature.swift'), 'utf8')).toBe('made');
      expect(readFileSync(join(app, 'Half.swift'), 'utf8')).toBe('half');
    });

    it.each(['둔', '지운'])(
      '앞의 폴더를 %s 채 새로 받은 폴더면 만든 것 없이 합치지 않고, 다시 만들 때 main에서 새로 시작해요',
      async (left) => {
        const checked = head();
        execFileSync('git', ['clone', '--quiet', '--single-branch', `file://${app}`, join(home, 'fresh')]);
        if (left === '지운') rmSync(app, { recursive: true });
        choose('fresh');
        await expect(workspace.map('a', checked, signal)).rejects.toThrow(ELSEWHERE);
        await expect(open({ checked })).rejects.toThrow(ELSEWHERE);
        expect(await open()).toEqual([]);
        expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
        expect(git('merge-base', 'main', branchOf('a'))).toBe(git('rev-parse', 'main'));
      },
    );

    it.each(['둔', '지운'])(
      '새로 받은 폴더에서 다시 만든 뒤 그 폴더를 %s 채 처음 폴더로 돌아오면, 거기서 만든 것을 섞지 않고 여기서 만들던 데서 이어 가요',
      async (left) => {
        const fresh = join(home, 'fresh');
        execFileSync('git', ['clone', '--quiet', '--single-branch', `file://${app}`, fresh]);
        commit('Merged.swift', 'merged');
        choose('fresh');
        await open();
        put('Feature.swift', 'again');
        await workspace.commit('a', '다시 만듦', signal);
        if (left === '지운') rmSync(fresh, { recursive: true });
        choose('app');
        await expect(map()).rejects.toThrow(ELSEWHERE);
        await open();
        expect(await open()).toEqual([]);
        expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('made');
        expect(git('diff', '--name-status', 'main', branchOf('a'))).toBe(
          'A\tFeature.swift\nA\tproduct/prd/a.json\n',
        );
      },
    );
  });

  it('만들다 취소한 것은 다른 폴더를 이어 다시 만들었다가 돌아와도 남아 있어요', async () => {
    await open();
    execFileSync('cp', ['-R', app, join(home, 'second')]);
    put('Half.swift', 'half');
    const second = new GitAppWorkspace(join(home, 'second'), join(home, 'builds'));
    await second.open({ request: 'a', createdAt: 10, prd: PRD, agent: 'codex' }, signal);
    expect(existsSync(join(copy, 'Half.swift'))).toBe(false);
    await open();
    expect(readFileSync(join(copy, 'Half.swift'), 'utf8')).toBe('half');
  });

  it('앱 폴더를 복사해서 따로 이어도 앞의 앱의 사본과 사람이 만든 워크트리는 그대로 둬요', async () => {
    commit('product/map.json', '{}');
    await open();
    const mine = join(home, 'mine');
    git('worktree', 'add', '--quiet', mine);
    execFileSync('cp', ['-R', app, join(home, 'second')]);
    const copies = join(home, 'second builds');
    const opening: Opening = { request: 'b', createdAt: 10, prd: PRD, agent: 'codex' };
    await new GitAppWorkspace(join(home, 'second'), copies).open(opening, signal);
    renameSync(join(home, 'second'), join(home, 'moved'));
    await new GitAppWorkspace(join(home, 'moved'), copies).open(opening, signal);
    const repository = ['rev-parse', '--path-format=absolute', '--git-common-dir'];
    for (const folder of [copy, mine]) expect(git('-C', folder, ...repository)).toBe(git(...repository));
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
      expect(await merge()).toBe(head());
      expect(readFileSync(join(app, 'Feature.swift'), 'utf8')).toBe('made');
      expect(existsSync(join(app, 'dd/Logs/Test/1.xcresult'))).toBe(true);
      expect(readFileSync(join(app, 'note.txt'), 'utf8')).toBe('적던 것');
    });

    it('결과를 여러 곳에 쌓는 앱이면 모두 옮겨요', async () => {
      vi.stubEnv('RESULTS', 'dd/Logs/Test .build/server.json');
      put('.build/server.json', '{}');
      expect(await merge()).toBe(head());
      expect(existsSync(join(app, 'dd/Logs/Test/1.xcresult'))).toBe(true);
      expect(readFileSync(join(app, '.build/server.json'), 'utf8')).toBe('{}');
    });

    it('만드는 사이에 main이 바뀌었으면 합치지 않아요', async () => {
      commit('Other.swift', 'other');
      expect(await merge()).toBe(null);
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    });

    it('이미 main에 들어간 것을 다시 합치라고 하면 합쳤다고 답해요', async () => {
      expect(await merge()).toBe(head());
      const before = calls();
      expect(await merge()).toBe(head());
      expect(calls()).toBe(before);
      commit('Other.swift', 'other');
      expect(await merge()).toBe(git('rev-parse', 'main').trim());
      expect(git('log', '-1', '--format=%s', 'main')).toBe('Other.swift\n');
    });

    it('검사한 뒤에 사본이 바뀌었으면 합치지 않아요', async () => {
      const checked = head();
      writeFileSync(join(copy, 'Feature.swift'), '검사하지 않은 것');
      await workspace.commit('a', '다시 만듦', signal);
      expect(await workspace.merge('a', checked, signal)).toBe(null);
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    });

    it('커밋하지 않은 변경과 겹치면 그 변경을 지키고 까닭을 말해요', async () => {
      writeFileSync(join(app, 'Feature.swift'), '적던 것');
      await expect(merge()).rejects.toThrow('커밋하지 않은 변경과 겹쳐서');
      expect(readFileSync(join(app, 'Feature.swift'), 'utf8')).toBe('적던 것');
    });

    it('앱 폴더에서 다른 브랜치를 보고 있으면 그 폴더는 두고 main만 옮겨요', async () => {
      git('switch', '--quiet', '-c', 'mine');
      expect(await merge()).toBe(head());
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
      expect(git('rev-parse', 'main')).toBe(git('rev-parse', branchOf('a')));
    });

    it('main을 다른 워크트리에서 보고 있으면 거기에 합치고, 고치던 것과 겹치면 지켜요', async () => {
      git('switch', '--quiet', '-c', 'mine');
      const elsewhere = join(home, 'elsewhere');
      git('worktree', 'add', '--quiet', elsewhere, 'main');
      writeFileSync(join(elsewhere, 'Feature.swift'), '적던 것');
      await expect(merge()).rejects.toThrow('커밋하지 않은 변경과 겹쳐서');
      expect(readFileSync(join(elsewhere, 'Feature.swift'), 'utf8')).toBe('적던 것');
      rmSync(join(elsewhere, 'Feature.swift'));
      expect(await merge()).toBe(head());
      expect(readFileSync(join(elsewhere, 'Feature.swift'), 'utf8')).toBe('made');
      expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
    });

    it('main을 보던 워크트리의 폴더가 없으면 겹쳤다고 하지 않고 어느 폴더 때문인지 말해요', async () => {
      git('switch', '--quiet', '-c', 'mine');
      const gone = join(home, 'gone');
      git('worktree', 'add', '--quiet', gone, 'main');
      rmSync(gone, { recursive: true });
      await expect(merge()).rejects.toThrow(/브랜치에 합치지 못했어요[^]*\/gone'/);
    });

    it('main에 없는 것이 남은 사본은 커밋하지 않았어도 서버보다 앞선 것으로 봐요', async () => {
      expect(await workspace.isAhead('a')).toBe(true);
      await merge();
      writeFileSync(join(copy, 'mise.local.toml'), '[env]');
      expect(await workspace.isAhead('a')).toBe(false);
      git('config', 'status.showUntrackedFiles', 'no');
      put('Half.swift', 'half');
      expect(await workspace.isAhead('a')).toBe(true);
      await workspace.commit('a', '더 만듦', signal);
      expect(await workspace.isAhead('a')).toBe(true);
    });

    it('지운 요청이면 지운 뒤에 받은 요청의 사본만 서버보다 앞선 것으로 봐요', async () => {
      expect(await workspace.isAhead('a', 11)).toBe(false);
      expect(await workspace.isAhead('a', 9)).toBe(true);
    });

    it('합치고 사본을 지웠거나 그 사본에서 다음 것을 만들고 있어도, 합친 것은 앱에서 읽고 합쳤다고 답해요', async () => {
      const checked = head();
      await merge();
      commit('product/map.json', '{"title":"그 뒤의 맵"}');
      const merged = git('rev-parse', 'main').trim();
      const again = async (): Promise<void> => {
        const { definition, structure } = await workspace.map('a', checked, signal);
        expect(definition).toEqual({ title: '그 뒤의 맵' });
        expect(structure).toEqual(STRUCTURE);
        expect(await workspace.merge('a', checked, signal)).toBe(merged);
      };
      put('Half.swift', 'half');
      await workspace.commit('a', '더 만듦', signal);
      await again();
      expect(existsSync(join(app, 'Half.swift'))).toBe(false);
      await workspace.discard('a');
      await again();
    });
  });

  it('사본에서 바뀐 파일을 한 번에 내놓아요', async () => {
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
    const base = git('rev-parse', 'main').trim();
    commit('Later.swift', 'later');
    const { range, files } = await workspace.made('a', signal);
    expect(range).toEqual({ base, head: head() });
    expect(files.map(({ kind, was, path }) => [kind, was, path])).toEqual([
      ['added', undefined, 'App.swift'],
      ['added', undefined, 'Image.png'],
      ['deleted', undefined, 'Old.swift'],
      ['added', undefined, 'product/prd/a.json'],
      ['renamed', '한글 이름.swift', '새 이름.swift'],
    ]);
    expect(files[0]).toMatchObject({ added: 1, removed: 0, patch: '@@ -0,0 +1 @@\n+diff --git a/x b/x' });
    expect(files[1]).toMatchObject({ added: 0, patch: '' });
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

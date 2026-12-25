import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { Opening } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { GitAppWorkspace } from './git-app-workspace.js';
import { isOnGitHub } from './github.js';
import { refreshReadingCopy } from './reading-copy.js';

const URL = 'https://github.com/team/shop';
const PULL = `${URL}/pull/1`;
const TEXT = { title: '공유', body: '친구에게 보내요.' };

const TOOL = `#!/bin/sh
case "$*" in
  "exec -- sh -c"*) shift 4; mkdir -p dd/Logs/Test/1.xcresult; TEST_DERIVED_DATA=dd sh -c "$@" ;;
  'env --json') echo '{}' ;;
esac
`;

/** 열린 PR 하나를 \`$HUB/../pull\`에 두고, 합치면 GitHub처럼 저장소의 \`main\`에 병합 커밋을 만들어요. */
const GH = `#!/bin/sh
set -e
pull="$HOME_DIR/pull"
main() { git -C "$HUB" rev-parse main; }
case "$1 $2" in
  'repo view') echo "$REPOSITORY" ;;
  'pr list')
    case "$*" in
      *'--state merged'*) if [ -f "$pull.merged" ]; then echo '[{"url":"${PULL}"}]'; else echo '[]'; fi ;;
      *) if [ -f "$pull" ]; then echo '[{"number":1,"url":"${PULL}"}]'; else echo '[]'; fi ;;
    esac ;;
  'pr create') printf '%s\\n' "$8" "\${10}" > "$pull"; echo '${PULL}' ;;
  'api --silent') printf '%s\\n' "$7" "$9" > "$pull" ;;
  'pr merge')
    if [ -n "$REFUSED" ]; then echo "$REFUSED" >&2; exit 1; fi
    [ "$(git -C "$HUB" rev-parse "$3")" = "$6" ]
    tree=$(git -C "$HUB" rev-parse "$6^{tree}")
    commit=$(git -C "$HUB" -c user.name=g -c user.email=g@g commit-tree "$tree" -p "$(main)" -p "$6" -m 'Merge pull request #1')
    git -C "$HUB" update-ref refs/heads/main "$commit"
    mv "$pull" "$pull.merged" ;;
esac
`;

describe('GitHub에 있는 앱의 사본', () => {
  const { signal } = new AbortController();
  let home: string;
  let hub: string;
  let app: string;
  let copy: string;
  let workspace: GitAppWorkspace;
  const gitIn = (folder: string, ...args: string[]): string =>
    execFileSync('git', args, { cwd: folder, encoding: 'utf8' }).trim();
  const commitIn = (folder: string, file: string, content: string): void => {
    writeFileSync(join(folder, file), content);
    gitIn(folder, 'add', file);
    gitIn(folder, 'commit', '--quiet', '-m', file);
  };
  const clone = (name: string): string => {
    const folder = join(home, name);
    gitIn(home, 'clone', '--quiet', hub, folder);
    gitIn(folder, 'config', 'user.name', name);
    gitIn(folder, 'config', 'user.email', `${name}@t`);
    return folder;
  };
  /** 다른 사람이 자기 컴퓨터에서 `branch`에 커밋해 올려요. */
  const push = (branch: string, file: string, content: string): void => {
    const theirs = clone(`mate-${file}`);
    gitIn(theirs, 'checkout', '--quiet', branch);
    commitIn(theirs, file, content);
    gitIn(theirs, 'push', '--quiet', 'origin', branch);
  };
  const open = (opening: Partial<Opening> = {}): Promise<string[]> =>
    workspace.open({ request: 'a', createdAt: 10, prd: {} as Prd, agent: 'codex', ...opening }, signal);
  const head = (): string => gitIn(app, 'rev-parse', 'request/a');
  const propose = (): Promise<string | null> => workspace.propose('a', head(), TEXT, signal);
  const merge = (): Promise<string | null> => workspace.merge('a', head(), signal);
  const make = async (content = 'made'): Promise<void> => {
    await open();
    writeFileSync(join(copy, 'Feature.swift'), content);
    await workspace.commit('a', '공유 만듦', signal);
  };
  const use = (name: string): void => {
    app = clone(name);
    // 주소는 GitHub의 것이지만 이 컴퓨터의 저장소에 붙어요.
    gitIn(app, 'remote', 'set-url', 'origin', URL);
    gitIn(app, 'config', `url.${hub}.insteadOf`, URL);
    copy = join(home, `${name} copies/a`);
    workspace = new GitAppWorkspace(app, join(home, `${name} copies`));
  };

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'pdd-github-'));
    hub = join(home, 'hub.git');
    writeFileSync(join(home, 'mise'), TOOL, { mode: 0o755 });
    writeFileSync(join(home, 'gh'), GH, { mode: 0o755 });
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    vi.stubEnv('HOME_DIR', home);
    vi.stubEnv('HUB', hub);
    vi.stubEnv('REFUSED', '');
    vi.stubEnv('REPOSITORY', '{"viewerPermission":"WRITE","mergeCommitAllowed":true}');
    const seed = join(home, 'seed');
    mkdirSync(seed);
    gitIn(seed, 'init', '--quiet', '-b', 'main');
    gitIn(seed, 'config', 'user.name', 't');
    gitIn(seed, 'config', 'user.email', 't@t');
    commitIn(seed, 'App.swift', 'app');
    gitIn(home, 'clone', '--quiet', '--bare', seed, hub);
    use('mine');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true });
  });

  it('검사한 것으로 PR을 열고, 다시 만들면 같은 PR을 고치고, 합치면 GitHub과 앱 폴더의 main이 같아요', async () => {
    await make();
    expect(await propose()).toBe(PULL);
    expect(readFileSync(join(home, 'pull'), 'utf8')).toBe('공유\n친구에게 보내요.\n');
    expect(gitIn(hub, 'rev-parse', 'request/a')).toBe(head());
    expect(gitIn(hub, 'log', '--format=%s', 'main')).toBe('App.swift');
    await make('again');
    expect(await propose()).toBe(PULL);
    expect(readFileSync(join(home, 'pull'), 'utf8')).toBe('title=공유\nbody=친구에게 보내요.\n');
    expect(gitIn(hub, 'rev-parse', 'request/a')).toBe(head());

    const merged = await merge();
    expect(merged).toBe(gitIn(hub, 'rev-parse', 'main'));
    expect(gitIn(app, 'rev-parse', 'main')).toBe(merged);
    expect(readFileSync(join(app, 'Feature.swift'), 'utf8')).toBe('again');
    expect(await merge()).toBe(merged);
    expect(await propose()).toBe(PULL);
    expect(await workspace.isAhead('a')).toBe(false);
  });

  it('검사한 뒤에 동료가 main에 합쳤으면 합치지 않고, 다시 열면 그것까지 합쳐요', async () => {
    await make();
    await propose();
    push('main', 'Mate.swift', 'mate');
    expect(await merge()).toBe(null);
    await open();
    expect(existsSync(join(copy, 'Mate.swift'))).toBe(true);
    await propose();
    expect(await merge()).toBe(gitIn(hub, 'rev-parse', 'main'));
    expect(readFileSync(join(app, 'Mate.swift'), 'utf8')).toBe('mate');
  });

  it('사람이 PR에 더한 커밋은 덮지 않고, 합치기 전에 그것까지 다시 검사하게 해요', async () => {
    await make();
    await propose();
    push('request/a', 'Review.swift', 'review');
    expect(await propose()).toBe(PULL);
    expect(gitIn(hub, 'log', '-1', '--format=%s', 'request/a')).toBe('Review.swift');
    expect(await merge()).toBe(null);
    await open();
    expect(readFileSync(join(copy, 'Review.swift'), 'utf8')).toBe('review');
    await propose();
    expect(await merge()).not.toBe(null);
  });

  it('GitHub이 합치지 못하게 하면 까닭을 말하고 앱 폴더는 그대로 둬요', async () => {
    await make();
    await propose();
    vi.stubEnv('REFUSED', '승인이 필요해요');
    await expect(merge()).rejects.toThrow('승인이 필요해요');
    expect(existsSync(join(app, 'Feature.swift'))).toBe(false);
  });

  it('앱 폴더에서 고치던 파일과 겹치면 GitHub에도 합치지 않아요', async () => {
    await make();
    await propose();
    writeFileSync(join(app, 'Feature.swift'), '적던 것');
    await expect(merge()).rejects.toThrow('커밋하지 않은 변경과 겹쳐서');
    expect(gitIn(hub, 'log', '--format=%s', 'main')).toBe('App.swift');
  });

  it('main을 다른 워크트리에서 보고 있으면 그 폴더도 GitHub과 같아지고, 거기서 고치던 것과 겹치면 합치지 않아요', async () => {
    await make();
    await propose();
    gitIn(app, 'switch', '--quiet', '-c', 'mine-only');
    const elsewhere = join(home, 'elsewhere');
    gitIn(app, 'worktree', 'add', '--quiet', elsewhere, 'main');
    writeFileSync(join(elsewhere, 'Feature.swift'), '적던 것');
    await expect(merge()).rejects.toThrow('커밋하지 않은 변경과 겹쳐서');
    expect(gitIn(hub, 'log', '--format=%s', 'main')).toBe('App.swift');
    rmSync(join(elsewhere, 'Feature.swift'));
    expect(await merge()).toBe(gitIn(elsewhere, 'rev-parse', 'HEAD'));
    expect(readFileSync(join(elsewhere, 'Feature.swift'), 'utf8')).toBe('made');
  });

  it('다른 Mac에서는 PR에 올려 둔 것을 이어서 만들고, 지웠다 다시 컨펌한 요청이면 새로 시작해요', async () => {
    await make();
    await propose();
    use('second');
    await open();
    expect(readFileSync(join(copy, 'Feature.swift'), 'utf8')).toBe('made');
    use('third');
    await open({ createdAt: 20, removedAt: 15 });
    expect(existsSync(join(copy, 'Feature.swift'))).toBe(false);
    expect(gitIn(hub, 'branch', '--list', 'request/a')).toBe('');
  });

  it('요청을 지우면 GitHub의 브랜치도 지워요', async () => {
    await make();
    await propose();
    await workspace.discard('a');
    expect(gitIn(hub, 'branch', '--list', 'request/a')).toBe('');
  });

  it('만들어도 합칠 수 없으면 만들기 전에 까닭을 말해요', async () => {
    vi.stubEnv('REPOSITORY', '{"viewerPermission":"READ","mergeCommitAllowed":true}');
    await expect(open()).rejects.toThrow('쓰기 권한');
    vi.stubEnv('REPOSITORY', '{"viewerPermission":"WRITE","mergeCommitAllowed":false}');
    await expect(open()).rejects.toThrow('Allow merge commits');
    vi.stubEnv('REPOSITORY', '{"viewerPermission":"WRITE","mergeCommitAllowed":true}');
    commitIn(app, 'Mine.swift', 'mine');
    await expect(open()).rejects.toThrow('GitHub에 없는 커밋');
  });

  it('대화하는 에이전트는 앱 폴더가 뒤처져 있어도 GitHub의 main을 읽어요', async () => {
    push('main', 'Mate.swift', 'mate');
    const reading = join(home, 'reading');
    await Promise.all([refreshReadingCopy(app, reading, signal), open()]);
    expect(readFileSync(join(reading, 'Mate.swift'), 'utf8')).toBe('mate');
  });

  it.each([
    ['git@github.com:team/shop.git', true],
    ['git@github-work:team/shop.git', true],
    ['ssh://git@github.com/team/shop', true],
    ['/Users/minji/github/shop', false],
    ['file:///Users/minji/github/shop', false],
    ['git@gitlab.com:github/shop.git', false],
  ])('%s가 GitHub인지 알아봐요: %s', async (url, expected) => {
    gitIn(app, 'remote', 'set-url', 'origin', url);
    expect(await isOnGitHub(app, signal)).toBe(expected);
  });
});

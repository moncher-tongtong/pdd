import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CodeStructure } from '../../features/code-structure/entities/code-structure.entity.js';
import { AppWorkspace } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { MappedCopy } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { ChangeRange, FileChange } from '../../features/request-build/entities/request-build.entity.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { must, run } from './command.js';
import { fileChanges } from './file-changes.js';
import { miseEnv } from './mise-env.js';

const MAIN = 'main';
const PRDS = 'product/prd';
const DEFINITION = 'product/map.json';

/** 이 컴퓨터에서만 쓰는 설정이에요. git에 없어서 사본에 따로 옮기고, 커밋하지도 않아요. */
const LOCAL_SETTINGS = 'mise.local.toml';

/**
 * 맵의 스캐너는 앱 폴더의 마지막 테스트 결과를 읽어요. 사본에서 통과한 결과를 옮겨야 합친 규칙이 확인된 것으로 나와요.
 * 결과가 어디에 쌓이는지는 앱의 `mise.toml`이 정해요. `TEST_RESULTS`가 없는 앱은 한 곳에만 쌓아요. `$0`은 앱 저장소예요.
 */
const SHARE_RESULTS = `set -e
for from in \${TEST_RESULTS:-"$TEST_DERIVED_DATA/Logs/Test"}; do
  mkdir -p "$(dirname "$0/$from")"
  if [ -d "$from" ]; then
    mkdir -p "$0/$from"
    cp -R "$(ls -td "$from"/*.xcresult | head -n 1)" "$0/$from"
  else
    cp "$from" "$0/$from"
  fi
done`;

const NO_MAIN = `앱 폴더의 \`${MAIN}\` 브랜치에 커밋이 있어야 만들 수 있어요. \`${MAIN}\`에 커밋한 뒤 이어서 만들어요.`;

const OLD_APP =
  '앱의 뼈대가 예전 것이라 만들 수 없어요. PDD의 README에 있는 "0.0.4까지의 앱 고치기"를 따라 고친 뒤 이어서 만들어요.';

/** 요청마다 앱 저장소의 git 워크트리를 하나씩 둬요. */
export class GitAppWorkspace extends AppWorkspace {
  /** `app`은 앱 저장소이고 `root`는 사본을 모아 두는 폴더예요. */
  constructor(
    private readonly app: string,
    private readonly root: string,
  ) {
    super();
  }

  async locked(): Promise<string[]> {
    const { LOCKED = '' } = await miseEnv(this.app);
    return LOCKED.split(/\s+/).filter(Boolean);
  }

  async open(
    requestId: string,
    prd: Prd,
    locked: readonly string[],
    prepare: (folder: string) => Promise<void>,
    signal: AbortSignal,
  ): Promise<{ folder: string; clashed: string[] }> {
    const copy = this.copy(requestId);
    const resumed = existsSync(copy);
    let clashed: string[] = [];
    if (resumed) clashed = await this.update(requestId, locked, signal);
    else await this.create(requestId, signal);
    const written = join(PRDS, `${requestId}.json`);
    mkdirSync(join(copy, PRDS), { recursive: true });
    writeFileSync(join(copy, written), `${JSON.stringify(prd, null, 2)}\n`);
    // 서버가 바꾼 것은 git의 인덱스에 올려 둬요. 그 뒤로 달라진 것이 에이전트가 바꾼 것이에요.
    await must(['git', 'add', '--', written], copy, signal);
    this.bringLocalSettings(copy);
    await must(['mise', 'trust'], copy, signal);
    await must(['mise', 'install'], copy, signal);
    const { ok } = await run(['mise', 'tasks', 'info', 'structure'], copy, signal);
    if (!ok) throw new Error(OLD_APP);
    await prepare(copy);
    // 만들던 것은 깨져 있거나 `main`과 충돌한 채일 수 있어요. 그래도 열어야 에이전트가 이어서 고쳐요.
    await (resumed ? run : must)(['mise', 'run', 'generate'], copy, signal);
    if (resumed && !clashed.length) await this.commit(requestId, `그사이 바뀐 ${MAIN} 브랜치를 합침`, signal);
    await must(['git', 'add', '--all'], copy, signal);
    // 올리면 git이 부딪힌 것을 푼 것으로 쳐요. 에이전트가 풀다 멈춰도 다시 알 수 있게 부딪힌 상태로 되돌려요.
    if (clashed.length) await must(['git', 'update-index', '--unresolve', '--', ...clashed], copy, signal);
    return { folder: copy, clashed };
  }

  async restore(requestId: string, locked: readonly string[], signal: AbortSignal): Promise<string[]> {
    const copy = this.copy(requestId);
    const changed = await filesIn(locked, ['diff', '--name-only'], copy, signal);
    if (changed.length) await must(['git', 'checkout', '--quiet', '--', ...changed], copy, signal);
    // 에이전트가 안쪽 폴더에 더한 `.gitignore`가 다른 파일을 숨기지 못하게, 앱의 것만 따라요.
    const added = await filesIn(locked, ['ls-files', '--others', '--exclude-from=.gitignore'], copy, signal);
    for (const path of added) rmSync(join(copy, path));
    return [...changed, ...added];
  }

  async commit(requestId: string, message: string, signal: AbortSignal): Promise<void> {
    const copy = this.copy(requestId);
    await must(['git', 'add', '--all'], copy, signal);
    await must(['git', 'reset', '--quiet', '--', LOCAL_SETTINGS], copy, signal);
    const { ok: unchanged } = await run(['git', 'diff', '--cached', '--quiet'], copy, signal);
    // 충돌을 우리 쪽 그대로 풀면 바뀐 것이 없어도 병합은 커밋해야 끝나요.
    if (unchanged && !(await this.merging(copy, signal))) return;
    // 만들다 만 것도 남겨야 해서 앱의 커밋 훅은 돌리지 않아요. 검사는 합치기 전에 서버가 해요.
    await must(['git', 'commit', '--quiet', '--no-verify', '-m', message], copy, signal);
  }

  async check(requestId: string, signal: AbortSignal): Promise<{ problem: string } | MappedCopy> {
    const copy = this.copy(requestId);
    const clashed = await this.clashed(copy, signal);
    if (clashed.length) return { problem: `병합 충돌 표시가 남아 있어요.\n${clashed.join('\n')}` };
    // git에 없는 것은 에이전트가 고쳐도 `restore`가 알 수 없어서 검사하기 전에 새로 갖춰요.
    this.bringLocalSettings(copy);
    for (const task of ['generate', 'check']) {
      const { ok, tail } = await run(['mise', 'run', task], copy, signal);
      if (!ok) return { problem: `앱의 검사(\`mise run ${task}\`)에 걸렸어요.\n${tail}` };
    }
    return this.map(requestId, signal);
  }

  async unseen(requestId: string, rules: string[]): Promise<string[]> {
    const shots = await this.shots(requestId);
    return shots ? rules.filter((rule) => !existsSync(join(shots, `${rule}.png`))) : [];
  }

  async shot(requestId: string, rule: string): Promise<Buffer | undefined> {
    const shots = await this.shots(requestId);
    const file = shots && join(shots, `${rule}.png`);
    return file && existsSync(file) ? readFile(file) : undefined;
  }

  async map(requestId: string, signal: AbortSignal): Promise<MappedCopy> {
    const copy = this.copy(requestId);
    // `main`과 합치다 멈춘 사본의 파일에는 충돌 표시가 있어서, 합칠 커밋에 든 것을 읽어요.
    const definition = await must(['git', 'show', `HEAD:${DEFINITION}`], copy, signal);
    return { definition: JSON.parse(definition), structure: await this.structure(copy, signal) };
  }

  async merge(requestId: string, checked: string, signal: AbortSignal): Promise<boolean> {
    const branch = this.branch(requestId);
    const made = (await must(['git', 'rev-parse', branch], this.app, signal)).trim();
    if (made !== checked) return false;
    const follows = ['git', 'merge-base', '--is-ancestor'];
    const { ok: current } = await run([...follows, MAIN, branch], this.app, signal);
    // 합치고 나서 그것을 적기 전에 서버가 꺼졌으면, 그 뒤에 `main`이 더 나아갔어도 이미 합친 것이에요.
    if (!current) return (await run([...follows, branch, MAIN], this.app, signal)).ok;
    const opened = (await must(['git', 'branch', '--show-current'], this.app, signal)).trim();
    // 앱 폴더에서 다른 브랜치를 보고 있으면 그 폴더는 두고 main만 옮겨요.
    const move =
      opened === MAIN
        ? ['git', 'merge', '--quiet', '--ff-only', branch]
        : ['git', 'fetch', '--quiet', '.', `${branch}:${MAIN}`];
    const { signal: never } = new AbortController();
    await must(['mise', 'exec', '--', 'sh', '-c', SHARE_RESULTS, this.app], this.copy(requestId), never);
    const { ok, tail } = await run(move, this.app, never);
    if (!ok)
      throw new Error(`앱 폴더의 변경과 겹쳐서 합치지 못했어요. 커밋하거나 되돌린 뒤 합쳐요.\n${tail}`);
    return true;
  }

  async range(requestId: string, signal: AbortSignal): Promise<ChangeRange> {
    const branch = this.branch(requestId);
    const base = await must(['git', 'merge-base', MAIN, branch], this.app, signal);
    const head = await must(['git', 'rev-parse', branch], this.app, signal);
    return { base: base.trim(), head: head.trim() };
  }

  async changes({ base, head }: ChangeRange): Promise<FileChange[]> {
    const { signal } = new AbortController();
    const diff = ['git', 'diff', '--no-ext-diff', '--no-color', '--find-renames', base, head];
    const [counts, patches] = await Promise.all([
      must([...diff, '--numstat', '-z'], this.app, signal),
      must([...diff, '--patch'], this.app, signal),
    ]);
    return fileChanges(counts, patches);
  }

  async discard(requestId: string): Promise<void> {
    const copy = this.copy(requestId);
    if (!existsSync(copy)) return;
    const { signal } = new AbortController();
    await must(['git', 'worktree', 'remove', '--force', copy], this.app, signal);
    await must(['git', 'branch', '--quiet', '-D', this.branch(requestId)], this.app, signal);
  }

  branch(requestId: string): string {
    return `request/${requestId}`;
  }

  private copy(requestId: string): string {
    return join(this.root, requestId);
  }

  /** 앱의 검사가 화면으로 확인할 규칙마다 이미지를 남기는 폴더예요. */
  private async shots(requestId: string): Promise<string | undefined> {
    const { SHOTS } = await miseEnv(this.app);
    return SHOTS && join(this.copy(requestId), SHOTS);
  }

  private async structure(copy: string, signal: AbortSignal): Promise<CodeStructure> {
    return JSON.parse(await must(['mise', 'run', '--quiet', 'structure'], copy, signal)) as CodeStructure;
  }

  private async create(requestId: string, signal: AbortSignal): Promise<void> {
    const { ok } = await run(['git', 'rev-parse', '--quiet', '--verify', MAIN], this.app, signal);
    if (!ok) throw new Error(NO_MAIN);
    const branch = this.branch(requestId);
    // 사본을 만들다 멈추면 git이 폴더만 치우고 브랜치는 남겨 둬요.
    const { ok: left } = await run(
      ['git', 'rev-parse', '--quiet', '--verify', `refs/heads/${branch}`],
      this.app,
      signal,
    );
    const from = left ? [this.copy(requestId), branch] : ['-b', branch, this.copy(requestId), MAIN];
    await must(['git', 'worktree', 'add', ...from], this.app, signal);
  }

  private async merging(copy: string, signal: AbortSignal): Promise<boolean> {
    const { ok } = await run(['git', 'rev-parse', '--quiet', '--verify', 'MERGE_HEAD'], copy, signal);
    return ok;
  }

  /** `main`과 합치다 부딪혀서 아직 풀지 않은 파일이에요. 커밋한 뒤에는 파일에 남은 표시로만 알 수 있어요. */
  private async clashed(copy: string, signal: AbortSignal): Promise<string[]> {
    const { stdout: unmerged } = await run(
      ['git', 'diff', '--name-only', '--diff-filter=U', '-z'],
      copy,
      signal,
    );
    const { stdout: marked } = await run(
      ['git', 'grep', '-lIz', '-e', '^<<<<<<< ', '-e', '^>>>>>>> '],
      copy,
      signal,
    );
    return [...new Set(`${unmerged}${marked}`.split('\0').filter(Boolean))];
  }

  /**
   * 만들다 멈춘 것을 커밋해 두고 그사이 바뀐 `main`을 합쳐요. 충돌하면 에이전트가 풀게 표시를 남겨 두고 그 파일을 돌려줘요.
   * 풀다 멈췄으면 새로 합치지 않고 그것부터 마저 풀게 해요.
   *
   * 멈출 때는 `restore`를 거치지 않으니, 막은 자리는 충돌했든 고쳐졌든 `main`의 것으로 되돌려요.
   */
  private async update(requestId: string, locked: readonly string[], signal: AbortSignal): Promise<string[]> {
    const copy = this.copy(requestId);
    const solving = (await this.merging(copy, signal)) && (await this.clashed(copy, signal)).length > 0;
    if (!solving) {
      await this.commit(requestId, '만들다 멈춘 것을 남겨 둠', signal);
      const { ok, tail } = await run(
        ['git', 'merge', '--ff', '--no-verify', '--no-edit', MAIN],
        copy,
        signal,
      );
      if (!ok && !(await this.merging(copy, signal)))
        throw new Error(`사본에 \`${MAIN}\`을 합치지 못했어요.\n${tail}`);
    }
    const moved = await filesIn(locked, ['diff', '--name-only', '--no-renames', MAIN], copy, signal);
    const reset = ['git', 'restore', '--source', MAIN, '--staged', '--worktree', '--', ...moved];
    if (moved.length) await must(reset, copy, signal);
    return this.clashed(copy, signal);
  }

  private bringLocalSettings(copy: string): void {
    const settings = join(this.app, LOCAL_SETTINGS);
    if (existsSync(settings)) copyFileSync(settings, join(copy, LOCAL_SETTINGS));
    else rmSync(join(copy, LOCAL_SETTINGS), { force: true });
  }
}

/** `paths`에서 git의 `command`가 찾은 파일이에요. Mac의 디스크는 `.Mise.toml`도 `.mise.toml`로 열어 줘서 대소문자를 가리지 않아요. */
async function filesIn(
  paths: readonly string[],
  command: string[],
  copy: string,
  signal: AbortSignal,
): Promise<string[]> {
  const specs = paths.map((path) => `:(glob,icase)${path}`);
  return (await must(['git', ...command, '-z', '--', ...specs], copy, signal)).split('\0').filter(Boolean);
}

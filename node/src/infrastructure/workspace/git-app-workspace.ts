import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CodeStructure } from '../../features/code-structure/entities/code-structure.entity.js';
import { AppWorkspace } from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { ChangeRange, FileChange } from '../../features/request-build/entities/request-build.entity.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { must, run } from './command.js';
import { fileChanges } from './file-changes.js';

const MAIN = 'main';
const PRDS = 'product/prd';
const DEFINITION = 'product/map.json';

/** 이 컴퓨터에서만 쓰는 설정이에요. git에 없어서 사본에 따로 옮기고, 커밋하지도 않아요. */
const LOCAL_SETTINGS = 'mise.local.toml';

/**
 * 맵의 스캐너는 앱 폴더의 마지막 테스트 결과를 읽어요. 사본에서 통과한 결과를 옮겨야 합친 규칙이 확인된 것으로 나와요.
 * 어디에 쌓이는지는 앱의 `mise.toml`이 정해요. `$0`은 앱 저장소예요.
 */
const SHARE_RESULTS = `set -e
to="$0/$TEST_DERIVED_DATA/Logs/Test"
mkdir -p "$to"
cp -R "$(ls -td "$TEST_DERIVED_DATA"/Logs/Test/*.xcresult | head -n 1)" "$to"`;

const NO_MAIN = `앱 폴더의 \`${MAIN}\` 브랜치에 커밋이 있어야 만들 수 있어요. \`${MAIN}\`에 커밋한 뒤 이어서 만들어요.`;

/** 요청마다 앱 저장소의 git 워크트리를 하나씩 둬요. */
export class GitAppWorkspace extends AppWorkspace {
  /** `app`은 앱 저장소이고 `root`는 사본을 모아 두는 폴더예요. */
  constructor(
    private readonly app: string,
    private readonly root: string,
  ) {
    super();
  }

  async open(
    requestId: string,
    prd: Prd,
    prepare: (folder: string) => Promise<void>,
    signal: AbortSignal,
  ): Promise<string> {
    const copy = this.copy(requestId);
    const merged = existsSync(copy)
      ? await this.update(requestId, signal)
      : await this.create(requestId, signal);
    const written = join(PRDS, `${requestId}.json`);
    mkdirSync(join(copy, PRDS), { recursive: true });
    writeFileSync(join(copy, written), `${JSON.stringify(prd, null, 2)}\n`);
    // 서버가 바꾼 것은 git의 인덱스에 올려 둬요. 그 뒤로 달라진 것이 에이전트가 바꾼 것이에요.
    await must(['git', 'add', '--', written], copy, signal);
    // 충돌하면 표시를 남겨 두고 에이전트가 풀어요. 표시가 든 설정으로는 도구를 갖출 수 없어요.
    if (!merged) return copy;
    const settings = join(this.app, LOCAL_SETTINGS);
    if (existsSync(settings)) copyFileSync(settings, join(copy, LOCAL_SETTINGS));
    await must(['mise', 'trust'], copy, signal);
    await must(['mise', 'install'], copy, signal);
    await must(['mise', 'exec', '--', 'npm', 'ci'], copy, signal);
    await prepare(copy);
    await must(['mise', 'run', 'generate'], copy, signal);
    await must(['git', 'add', '--all'], copy, signal);
    return copy;
  }

  async restore(requestId: string, paths: readonly string[], signal: AbortSignal): Promise<string[]> {
    const copy = this.copy(requestId);
    const listed = async (...command: string[]): Promise<string[]> =>
      (await must(['git', ...command, '-z', '--', ...paths], copy, signal)).split('\0').filter(Boolean);
    const changed = await listed('diff', '--name-only');
    const added = await listed('ls-files', '--others', '--exclude-standard');
    if (changed.length) await must(['git', 'checkout', '--quiet', '--', ...changed], copy, signal);
    for (const path of added) rmSync(join(copy, path));
    return [...changed, ...added];
  }

  async commit(requestId: string, message: string, signal: AbortSignal): Promise<void> {
    const copy = this.copy(requestId);
    await must(['git', 'add', '--all'], copy, signal);
    await must(['git', 'reset', '--quiet', '--', LOCAL_SETTINGS], copy, signal);
    const { ok: unchanged } = await run(['git', 'diff', '--cached', '--quiet'], copy, signal);
    // 충돌을 우리 쪽 그대로 풀면 바뀐 것이 없어도 병합은 커밋해야 끝나요.
    const { ok: merging } = await run(
      ['git', 'rev-parse', '--quiet', '--verify', 'MERGE_HEAD'],
      copy,
      signal,
    );
    if (!unchanged || merging) await must(['git', 'commit', '--quiet', '-m', message], copy, signal);
  }

  async check(requestId: string, signal: AbortSignal): Promise<{ problem: string } | CodeStructure> {
    const copy = this.copy(requestId);
    for (const task of ['generate', 'check']) {
      const { ok, tail } = await run(['mise', 'run', task], copy, signal);
      if (!ok) return { problem: `\`mise run ${task}\`가 실패했어요.\n${tail}` };
    }
    return this.structure(copy, signal);
  }

  async map(
    requestId: string,
    signal: AbortSignal,
  ): Promise<{ definition: unknown; structure: CodeStructure }> {
    const copy = this.copy(requestId);
    const definition: unknown = JSON.parse(readFileSync(join(copy, DEFINITION), 'utf8'));
    return { definition, structure: await this.structure(copy, signal) };
  }

  async merge(requestId: string, checked: string, signal: AbortSignal): Promise<boolean> {
    const branch = this.branch(requestId);
    const made = (await must(['git', 'rev-parse', branch], this.app, signal)).trim();
    const { ok: current } = await run(['git', 'merge-base', '--is-ancestor', MAIN, branch], this.app, signal);
    if (made !== checked || !current) return false;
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

  private async structure(copy: string, signal: AbortSignal): Promise<CodeStructure> {
    return JSON.parse(await must(['mise', 'run', '--quiet', 'structure'], copy, signal)) as CodeStructure;
  }

  private async create(requestId: string, signal: AbortSignal): Promise<true> {
    const { ok } = await run(['git', 'rev-parse', '--quiet', '--verify', MAIN], this.app, signal);
    if (!ok) throw new Error(NO_MAIN);
    const add = ['git', 'worktree', 'add', '-b', this.branch(requestId), this.copy(requestId), MAIN];
    await must(add, this.app, signal);
    return true;
  }

  /** 만들다 멈춘 것을 커밋해 두고 그사이 바뀐 `main`을 합쳐요. 충돌하면 `false`예요. */
  private async update(requestId: string, signal: AbortSignal): Promise<boolean> {
    await this.commit(requestId, '만들다 멈춘 것을 남겨 둠', signal);
    const { ok } = await run(['git', 'merge', '--no-edit', MAIN], this.copy(requestId), signal);
    return ok;
  }
}

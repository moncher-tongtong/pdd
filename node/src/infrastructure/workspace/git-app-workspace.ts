import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import type { CodeStructure } from '../../features/code-structure/entities/code-structure.entity.js';
import {
  AppWorkspace,
  branchOf,
  SERVER_PLAN_FILE,
} from '../../features/request-build/interfaces/app-workspace.interface.js';
import type {
  MappedCopy,
  Opening,
  PullText,
} from '../../features/request-build/interfaces/app-workspace.interface.js';
import type { Made } from '../../features/request-build/entities/request-build.entity.js';
import { must, run, UNHOOKED } from './command.js';
import { fileChanges } from './file-changes.js';
import {
  assertCanMerge,
  deleteTheirBranch,
  isOnGitHub,
  latestMain,
  mainOf,
  mergedPull,
  openPull,
  theirBranch,
} from './github.js';
import { lockedIn } from './locked.js';
import { miseEnv } from './mise-env.js';

const MAIN = 'main';
const PRDS = 'product/prd';
const DEFINITION = 'product/map.json';

/** 이 컴퓨터에서만 쓰는 설정이에요. git에 없어서 사본에 따로 옮기고, 커밋하지도 않아요. */
const LOCAL_SETTINGS = 'mise.local.toml';

/** git이 앱 저장소에 워크트리마다 두는 폴더에 사본을 만든 때를 적는 파일이에요. */
const BORN = 'pdd-born';

/** 브랜치가 언제 받은 요청의 것인지 적는 git 설정이에요. 브랜치를 지우면 git이 함께 지워요. */
const createdKey = (requestId: string): string => `branch.${branchOf(requestId)}.pdd-created`;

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

/** 프로젝트에 깐 플러그인은 깐 폴더에서만 불려서 사본에도 깔아요. */
const CLAUDE_PLUGIN = ['claude', 'plugin', 'install', 'pdd-swift@pdd', '--scope', 'project'];

const NO_MAIN = `앱 폴더의 \`${MAIN}\` 브랜치에 커밋이 있어야 구현할 수 있어요. \`${MAIN}\`에 커밋한 뒤 다시 시도해 주세요.`;

const UNPUSHED = `앱 폴더의 \`${MAIN}\`에 GitHub에 없는 커밋이 있어요. \`${MAIN}\`을 푸시한 뒤 다시 시도해 주세요.`;

const OLD_APP =
  '앱의 템플릿이 예전 버전이라 구현할 수 없어요. PDD 저장소의 README에 있는 "0.0.4까지의 앱 고치기"를 따라 고친 뒤 다시 시도해 주세요.';

const OVERLAPPED = `앱 저장소의 \`${MAIN}\` 브랜치를 연 폴더에 있는 커밋하지 않은 변경과 겹쳐서 합치지 못했어요. 변경을 커밋하거나 되돌린 뒤 다시 합쳐 주세요.`;

const UNMOVED = `앱 저장소의 \`${MAIN}\` 브랜치에 합치지 못했어요. 아래 이유를 해결한 뒤 다시 합쳐 주세요.`;

const ELSEWHERE =
  '구현한 코드가 지금 연결한 앱 폴더에 없어서 합치지 못했어요. 구현할 때 연결했던 폴더를 다시 연결하거나 수정을 요청해서 다시 구현하게 해 주세요.';

/** 요청마다 앱 저장소의 git 워크트리를 하나씩 둬요. */
export class GitAppWorkspace extends AppWorkspace {
  /** `app`은 앱 저장소이고 `root`는 사본을 모아 두는 폴더예요. */
  constructor(
    private readonly app: string,
    private readonly root: string,
  ) {
    super();
  }

  async open(opening: Opening, signal: AbortSignal): Promise<string[]> {
    const { request: requestId, createdAt, removedAt, prd, agent, checked } = opening;
    const copy = this.copy(requestId);
    const main = await this.readyMain(signal);
    await this.leave(requestId, signal);
    if (removedAt !== undefined && !(await this.isSince(requestId, removedAt))) await this.discard(requestId);
    const resumed =
      (await this.follows(copy, signal)) ||
      (await this.create(requestId, main, { createdAt, isAnew: removedAt !== undefined }, signal));
    writeFileSync(join(placeOf(copy), BORN), String(bornAt(copy)));
    const clashed = resumed ? await this.update(requestId, main, signal) : [];
    const holds = ['git', 'merge-base', '--is-ancestor'];
    if (checked && !(await run([...holds, checked, 'HEAD'], copy, signal)).ok) throw new Error(ELSEWHERE);
    const written = join(PRDS, `${requestId}.json`);
    mkdirSync(join(copy, PRDS), { recursive: true });
    writeFileSync(join(copy, written), `${JSON.stringify(prd, null, 2)}\n`);
    // 러너가 바꾼 것은 git의 인덱스에 올려 둬요. 그 뒤로 달라진 것이 에이전트가 바꾼 것이에요.
    await must(['git', 'add', '--', written], copy, signal);
    bringLocalSettings(this.app, copy);
    await must(['mise', 'trust'], copy, signal);
    await must(['mise', 'install'], copy, signal);
    const { ok } = await run(['mise', 'tasks', 'info', 'structure'], copy, signal);
    if (!ok) throw new Error(OLD_APP);
    if (agent === 'claude') await must(CLAUDE_PLUGIN, copy, signal);
    // 만들던 것은 깨져 있거나 `main`과 충돌한 채일 수 있어요. 그래도 열어야 에이전트가 이어서 고쳐요.
    await (resumed ? run : must)(['mise', 'run', 'generate'], copy, signal);
    if (resumed && !clashed.length)
      await this.commit(requestId, `지금 PRD와 최신 ${MAIN} 브랜치 반영`, signal);
    await must(['git', 'add', '--all'], copy, signal);
    // 올리면 git이 부딪힌 것을 푼 것으로 쳐요. 에이전트가 풀다 멈춰도 다시 알 수 있게 부딪힌 상태로 되돌려요.
    if (clashed.length) await must(['git', 'update-index', '--unresolve', '--', ...clashed], copy, signal);
    return clashed;
  }

  async restore(requestId: string, signal: AbortSignal): Promise<string[]> {
    const copy = this.copy(requestId);
    const locked = await lockedIn(this.app, signal);
    const changed = await filesIn(locked, ['diff', '--name-only'], copy, signal);
    if (changed.length) await must([...UNHOOKED, 'checkout', '--quiet', '--', ...changed], copy, signal);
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
    // 만들다 만 것도 남겨야 해서 앱의 커밋 훅은 돌리지 않아요. 검사는 합치기 전에 따로 돌려요.
    await must(['git', 'commit', '--quiet', '--no-verify', '-m', message], copy, signal);
  }

  async check(requestId: string, signal: AbortSignal): Promise<{ problem: string } | MappedCopy> {
    const copy = this.copy(requestId);
    const clashed = await this.clashed(copy, signal);
    if (clashed.length) return { problem: `병합 충돌 표시가 남아 있어요.\n${clashed.join('\n')}` };
    // git에 없는 것은 에이전트가 고쳐도 `restore`가 알 수 없어서 검사하기 전에 새로 갖춰요.
    bringLocalSettings(this.app, copy);
    for (const task of ['generate', 'check']) {
      const { ok, tail } = await run(['mise', 'run', task], copy, signal);
      if (!ok) return { problem: `앱의 검사(\`mise run ${task}\`)를 통과하지 못했어요.\n${tail}` };
    }
    return this.mapIn(copy, 'HEAD', signal);
  }

  async unseen(requestId: string, rules: string[], signal: AbortSignal): Promise<string[]> {
    const shots = await this.shots(this.copy(requestId), signal);
    return shots ? rules.filter((rule) => !existsSync(join(shots, `${rule}.png`))) : [];
  }

  async made(requestId: string, signal: AbortSignal): Promise<Omit<Made, 'shots'>> {
    const head = await this.commitOf('HEAD', this.copy(requestId), signal);
    const base = (
      await must(['git', 'merge-base', await mainOf(this.app, signal), head], this.app, signal)
    ).trim();
    const diff = ['git', 'diff', '--no-ext-diff', '--no-color', '--find-renames', base, head];
    const [counts, patches] = await Promise.all([
      must([...diff, '--numstat', '-z'], this.app, signal),
      must([...diff, '--patch'], this.app, signal),
    ]);
    return { range: { base, head }, files: fileChanges(counts, patches) };
  }

  async shot(requestId: string, rule: string, signal: AbortSignal): Promise<string | null> {
    const shots = await this.shots(this.copy(requestId), signal);
    const file = shots && join(shots, `${rule}.png`);
    return file && existsSync(file) ? readFile(file, 'base64') : null;
  }

  async map(requestId: string, checked: string, signal: AbortSignal): Promise<MappedCopy> {
    if (await this.isMerged(checked, signal))
      return this.mapIn(this.app, await mainOf(this.app, signal), signal);
    const copy = this.copy(requestId);
    if (!(await this.follows(copy, signal))) throw new Error(ELSEWHERE);
    return this.mapIn(copy, 'HEAD', signal);
  }

  async merge(requestId: string, checked: string, signal: AbortSignal): Promise<string | null> {
    const main = await latestMain(this.app, signal);
    // 합친 것을 적기 전에 서버가 꺼졌거나, 합치기 전의 백업으로 서버를 되돌렸거나, 사람이 GitHub에서 합친 것이에요.
    if (await this.isMerged(checked, signal)) return this.commitOf(main, this.app, signal);
    const copy = this.copy(requestId);
    const head = await this.commitOf('HEAD', copy, signal);
    if (head !== checked) return null;
    const theirs = await theirBranch(this.app, branchOf(requestId), signal);
    for (const ref of [main, MAIN, theirs]) if (ref && !(await this.holds(head, ref, signal))) return null;
    const opened = await this.openedMain(signal);
    const { signal: never } = new AbortController();
    // 연 폴더가 없으면 main만 옮겨요. 열어 둔 브랜치를 그렇게 옮기면 그 폴더의 파일은 옛것으로 남아서, git이 거절해요.
    const move = (to: string): ReturnType<typeof run> =>
      opened
        ? run(['git', 'merge', '--quiet', '--ff-only', to], opened, never)
        : run(['git', 'fetch', '--quiet', '.', `${to}:${MAIN}`], this.app, never);
    await must(['mise', 'exec', '--', 'sh', '-c', SHARE_RESULTS, this.app], copy, never);
    if (await isOnGitHub(this.app, signal)) {
      if (opened && (await this.overlaps(head, opened, never))) throw new Error(OVERLAPPED);
      const pull = ['gh', 'pr', 'merge', branchOf(requestId), '--merge', '--match-head-commit', head];
      const { ok, tail } = await run(pull, this.app, never);
      await latestMain(this.app, never);
      if (!(await this.isMerged(head, never))) {
        if (!(await this.holds(head, main, never))) return null;
        throw new Error(
          `GitHub에서 PR을 합치지 못했어요. PR에서 이유를 확인하고 다시 합쳐 주세요.\n${ok ? '' : tail}`,
        );
      }
      // 이미 GitHub에 합쳐서, 앱 폴더를 맞추지 못해도 합친 것이에요.
      const moved = await move(main);
      if (!moved.ok) console.error(`앱 폴더의 \`${MAIN}\`을 GitHub에 맞추지 못했어요.\n${moved.tail}`);
      return this.commitOf(main, this.app, never);
    }
    const { ok, tail } = await move(head);
    if (!ok) throw new Error(`${opened ? OVERLAPPED : UNMOVED}\n${tail}`);
    return head;
  }

  async propose(
    requestId: string,
    checked: string,
    text: PullText,
    signal: AbortSignal,
  ): Promise<string | null> {
    if (!(await isOnGitHub(this.app, signal))) return null;
    const branch = branchOf(requestId);
    await latestMain(this.app, signal);
    if (await this.isMerged(checked, signal)) return (await mergedPull(this.app, branch, signal)) ?? null;
    const theirs = await theirBranch(this.app, branch, signal);
    // 사람이 PR에 커밋을 더했으면 덮지 않아요. 합칠 때 그것까지 합쳐서 다시 검사해요.
    const commit = theirs && !(await this.holds(checked, theirs, signal)) ? theirs : checked;
    return openPull(this.app, branch, commit, text, signal);
  }

  /**
   * 사본에 서버가 모르는 것이 있는지예요. 서버를 백업으로 되돌리면 그 뒤에 만든 것은 이 Mac에만 있어요.
   *
   * `removedAt`은 요청을 지운 때를 1970년부터 센 초예요. 그 뒤에 받은 요청의 사본이면 다시 컨펌한 것을 서버가 잊은 것이에요.
   * 없으면 합친 요청이라 `main`에 없는 것이 남았는지 보고, 지금 이은 앱의 사본이 아니면 알 수 없어서 남은 것으로 봐요.
   */
  async isAhead(requestId: string, removedAt?: number): Promise<boolean> {
    if (removedAt !== undefined) return this.isSince(requestId, removedAt);
    const copy = this.copy(requestId);
    const { signal } = new AbortController();
    const main = await mainOf(this.app, signal);
    const unmerged = ['git', 'branch', '--no-merged', main, '--list', branchOf(requestId)];
    if (await must(unmerged, this.app, signal)) return true;
    if (!(await this.follows(copy, signal))) return existsSync(join(copy, '.git'));
    // 새 파일을 보이지 않게 해 둔 사람의 git 설정을 따르면 남은 것을 놓쳐요.
    const changed = ['git', 'status', '--porcelain', '--untracked-files=normal'];
    return (await must([...changed, '--', '.', `:(exclude)${LOCAL_SETTINGS}`], copy, signal)) !== '';
  }

  /** 사본과 거기서 만들던 것을 지워요. 앱 폴더에서 그 브랜치를 보고 있으면 브랜치는 남아요. */
  async discard(requestId: string): Promise<void> {
    const { signal } = new AbortController();
    await this.clear(requestId, signal);
    await run(['git', 'branch', '--quiet', '-D', branchOf(requestId)], this.app, signal);
    await deleteTheirBranch(this.app, branchOf(requestId), signal);
  }

  private copy(requestId: string): string {
    return join(this.root, requestId);
  }

  /**
   * 다른 앱 폴더를 이었으면 사본을 지우고 새로 만들어요. 앞의 폴더를 다시 이으면 이어 쓰게, 커밋하지 않은 것을 그 저장소의
   * 브랜치에 남겨요.
   */
  private async leave(requestId: string, signal: AbortSignal): Promise<void> {
    const copy = this.copy(requestId);
    if (!isWhole(copy)) return;
    const its = await repositoryOf(copy, signal);
    if (its && its !== (await repositoryOf(this.app, signal)))
      await this.commit(requestId, '구현하다 멈춘 코드를 남겨 둠', signal);
  }

  /**
   * 사본이 지금의 앱 폴더에서 나온 것인지예요. 앱 폴더를 옮겼으면 사본이 새 자리를 찾아가게 고쳐요.
   *
   * `git worktree repair`로 고치면 앱 폴더를 복사했을 때 앞의 앱의 사본과 사람이 만든 워크트리까지 이 앱의 것이 돼서,
   * 이 사본만 고쳐요.
   */
  private async follows(copy: string, signal: AbortSignal): Promise<boolean> {
    if (!isWhole(copy)) return false;
    const own = await repositoryOf(this.app, signal);
    const its = await repositoryOf(copy, signal);
    if (its) return its === own;
    if (!own) return false;
    // 다른 저장소에서 새로 만든 사본인데 그 저장소가 없어졌을 수도 있어요. 그때도 `place`는 남아 있어서 만든 때까지 봐요.
    const place = join(own, 'worktrees', basename(placeOf(copy)));
    const born = join(place, BORN);
    if (!existsSync(born) || readFileSync(born, 'utf8') !== String(bornAt(copy))) return false;
    writeFileSync(join(copy, '.git'), `${LINK}${place}\n`);
    return true;
  }

  /** 만들던 것이 `time`이나 그 뒤에 받은 요청의 것인지예요. 둘 다 서버가 적은 때라 이 Mac의 시계가 틀려도 맞아요. */
  private async isSince(requestId: string, time: number): Promise<boolean> {
    const { signal } = new AbortController();
    const read = ['git', 'config', '--default', '0', '--get', createdKey(requestId)];
    return Number(await must(read, this.app, signal)) >= time;
  }

  /** 새로 받은 앱의 `main`이에요. 만들어도 합칠 수 없으면 까닭을 던져요. */
  private async readyMain(signal: AbortSignal): Promise<string> {
    const { ok, tail } = await run(['git', 'rev-parse', '--quiet', '--verify', MAIN], this.app, signal);
    if (!ok) throw new Error(`${NO_MAIN}\n${tail}`.trim());
    if (await isOnGitHub(this.app, signal)) await assertCanMerge(this.app, signal);
    const main = await latestMain(this.app, signal);
    if (!(await this.holds(main, MAIN, signal))) throw new Error(UNPUSHED);
    return main;
  }

  private async isMerged(commit: string, signal: AbortSignal): Promise<boolean> {
    return this.holds(await mainOf(this.app, signal), commit, signal);
  }

  /** `main`을 연 폴더예요. 앱 폴더에서 다른 브랜치를 보고 있으면 사람이 만든 다른 워크트리일 수 있어요. */
  private async openedMain(signal: AbortSignal): Promise<string | undefined> {
    const listed = ['git', 'for-each-ref', '--format=%(worktreepath)', `refs/heads/${MAIN}`];
    const folder = (await must(listed, this.app, signal)).trim();
    return existsSync(folder) ? folder : undefined;
  }

  /** `head`가 바꾸는 파일을 `opened`에서 사람이 고치고 있는지예요. GitHub에 합친 뒤에는 되돌릴 수 없어서 먼저 봐요. */
  private async overlaps(head: string, opened: string, signal: AbortSignal): Promise<boolean> {
    const listed = async (...command: string[]): Promise<string[]> =>
      (await must(['git', ...command, '-z'], opened, signal)).split('\0').filter(Boolean);
    const coming = new Set(await listed('diff', '--name-only', '--no-renames', MAIN, head));
    const editing = [
      ...(await listed('diff', '--name-only', '--no-renames', 'HEAD')),
      ...(await listed('ls-files', '--others', '--exclude-standard')),
    ];
    return editing.some((path) => coming.has(path));
  }

  /** `commit`에 `other`까지 들어 있는지예요. */
  private async holds(commit: string, other: string, signal: AbortSignal): Promise<boolean> {
    return (await run(['git', 'merge-base', '--is-ancestor', other, commit], this.app, signal)).ok;
  }

  private async commitOf(name: string, folder: string, signal: AbortSignal): Promise<string> {
    return (await must(['git', 'rev-parse', name], folder, signal)).trim();
  }

  /** `main`과 합치다 멈춘 사본의 파일에는 충돌 표시가 있어서, 제품 정의와 서버 구성은 커밋에 든 것을 읽어요. */
  private async mapIn(folder: string, commit: string, signal: AbortSignal): Promise<MappedCopy> {
    const definition = await must(['git', 'show', `${commit}:${DEFINITION}`], folder, signal);
    const { ok, stdout } = await run(['git', 'show', `${commit}:${SERVER_PLAN_FILE}`], folder, signal);
    return {
      definition: JSON.parse(definition),
      structure: await this.structure(folder, signal),
      hosting: ok ? stdout : null,
    };
  }

  /** 앱의 검사가 화면으로 확인할 규칙마다 이미지를 남기는 폴더예요. */
  private async shots(copy: string, signal: AbortSignal): Promise<string | undefined> {
    const { SHOTS } = await miseEnv(this.app, signal);
    return SHOTS && join(copy, SHOTS);
  }

  private async structure(copy: string, signal: AbortSignal): Promise<CodeStructure> {
    return JSON.parse(await must(['mise', 'run', '--quiet', 'structure'], copy, signal)) as CodeStructure;
  }

  /**
   * 사본을 새로 만들고, 다른 Mac에서 GitHub에 올려 둔 것을 이어받았는지 돌려줘요. `isAnew`면 앞서 올린 것은 사람이 버린
   * 것이라 지우고 새로 시작해요.
   */
  private async create(
    requestId: string,
    main: string,
    { createdAt, isAnew }: { createdAt: number; isAnew: boolean },
    signal: AbortSignal,
  ): Promise<boolean> {
    const branch = branchOf(requestId);
    // 사본을 만들다 멈추면 git이 폴더만 치우고 브랜치는 남겨 둬요.
    const { ok: left } = await run(
      ['git', 'rev-parse', '--quiet', '--verify', `refs/heads/${branch}`],
      this.app,
      signal,
    );
    await this.clear(requestId, signal);
    // 앱의 훅이 실패하면 git은 사본을 다 만들고도 실패해서, 언제 받은 요청인지는 사본보다 먼저 적어요.
    let theirs: string | undefined;
    if (!left) {
      if (isAnew) await deleteTheirBranch(this.app, branch, signal);
      else theirs = await theirBranch(this.app, branch, signal);
      await must(['git', 'branch', '--no-track', branch, theirs ?? main], this.app, signal);
      await must(['git', 'config', createdKey(requestId), String(createdAt)], this.app, signal);
    }
    await must(['git', 'worktree', 'add', this.copy(requestId), branch], this.app, signal);
    return theirs !== undefined;
  }

  /**
   * 폴더만 남았거나 git의 목록에만 남은 사본도 지워요. 앱 폴더를 새 Mac으로 옮겼으면 목록에는 앞의 Mac에서 쓰던 자리가
   * 있어요. 목록에 없으면 git이 실패하지만 지울 것도 없어요.
   */
  private async clear(requestId: string, signal: AbortSignal): Promise<void> {
    const copy = this.copy(requestId);
    // 지우다 꺼져서 반만 남은 사본을 만들던 것으로 보지 않게 `.git`부터 지워요.
    await rm(join(copy, '.git'), { recursive: true, force: true });
    await rm(copy, { recursive: true, force: true });
    const listed = ['git', 'for-each-ref', '--format=%(worktreepath)', `refs/heads/${branchOf(requestId)}`];
    const before = (await must(listed, this.app, signal)).trim();
    // 사본의 폴더는 이름이 요청의 id예요. 사람이 이 브랜치를 보려고 만든 워크트리는 그대로 둬요.
    const gone = [copy, before].filter((path) => basename(path) === requestId && !existsSync(path));
    // 만들다 꺼진 사본은 git이 잠가 둬서 `--force`를 두 번 줘야 지워요.
    for (const path of gone)
      await run(['git', 'worktree', 'remove', '--force', '--force', path], this.app, signal);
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
  private async update(requestId: string, main: string, signal: AbortSignal): Promise<string[]> {
    const copy = this.copy(requestId);
    const solving = (await this.merging(copy, signal)) && (await this.clashed(copy, signal)).length > 0;
    if (!solving) {
      await this.commit(requestId, '구현하다 멈춘 코드를 남겨 둠', signal);
      const theirs = await theirBranch(this.app, branchOf(requestId), signal);
      for (const from of [theirs, main]) {
        if (!from) continue;
        const { ok, tail } = await run(
          ['git', 'merge', '--ff', '--no-verify', '--no-edit', from],
          copy,
          signal,
        );
        if (ok) continue;
        if (!(await this.merging(copy, signal)))
          throw new Error(`작업용 복사본에 \`${from}\`을 합치지 못했어요.\n${tail}`);
        // 하나씩만 풀 수 있어요. 남은 것은 합치기 전에 다시 열어서 합쳐요.
        break;
      }
    }
    const locked = await lockedIn(this.app, signal);
    const moved = await filesIn(locked, ['diff', '--name-only', '--no-renames', main], copy, signal);
    const reset = [...UNHOOKED, 'restore', '--source', main, '--staged', '--worktree', '--', ...moved];
    if (moved.length) await must(reset, copy, signal);
    return this.clashed(copy, signal);
  }
}

/** 사본의 `.git` 파일에서 git이 앱 저장소에 둔 폴더의 자리 앞에 적는 글이에요. */
const LINK = 'gitdir: ';

/** git이 앱 저장소에 이 사본의 것을 두는 폴더예요. 앱 폴더를 옮겼으면 앞의 자리예요. git 설정에 따라 사본에서 본 자리로도 적어요. */
const placeOf = (copy: string): string =>
  resolve(copy, readFileSync(join(copy, '.git'), 'utf8').trim().slice(LINK.length));

/**
 * git이 다 만든 사본인지예요. 폴더만 남은 사본에서 git을 부르면 위쪽 폴더의 저장소를 찾아 거기서 사람이 고치던 것을
 * 커밋해요. git은 사본을 만드는 동안 `locked`를 둬서, 만들다 꺼진 것에는 그 파일이 남아 있어요.
 */
const isWhole = (copy: string): boolean =>
  existsSync(join(copy, '.git')) && !existsSync(join(placeOf(copy), 'locked'));

/** 사본의 폴더를 만든 때를 1970년부터 센 밀리초예요. */
const bornAt = (copy: string): number => statSync(copy).birthtimeMs;

/** `folder`가 딸린 git 저장소예요. 저장소를 옮기거나 지웠으면 없어요. 이름의 대소문자만 바꾼 폴더는 같은 곳으로 봐요. */
async function repositoryOf(folder: string, signal: AbortSignal): Promise<string | undefined> {
  const asked = ['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'];
  const { ok, stdout } = await run(asked, folder, signal);
  return ok ? realpathSync.native(stdout.trim()) : undefined;
}

export function bringLocalSettings(app: string, copy: string): void {
  const settings = join(app, LOCAL_SETTINGS);
  if (existsSync(settings)) copyFileSync(settings, join(copy, LOCAL_SETTINGS));
  else rmSync(join(copy, LOCAL_SETTINGS), { force: true });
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

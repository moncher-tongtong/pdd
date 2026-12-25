import type { PullText } from '../../features/request-build/interfaces/app-workspace.interface.js';
import { must, run, step } from './command.js';

const LOCAL_MAIN = 'refs/heads/main';
const GITHUB_MAIN = 'refs/remotes/origin/main';

/** 앱 저장소마다 마지막으로 받은 것이에요. 대화와 만들기가 함께 받으면 git이 같은 ref를 고치다 실패해서 하나씩 받아요. */
const last = new Map<string, Promise<unknown>>();

/**
 * `origin`이 GitHub이면 `소유자/이름`이에요. SSH 설정에서 `github-work`처럼 바꿔 부른 것도 맞아요. 이 컴퓨터의 폴더를
 * 가리키면 없어요.
 */
export async function repositoryOf(app: string, signal: AbortSignal): Promise<string | null> {
  const { stdout } = await run(['git', 'config', '--get', 'remote.origin.url'], app, signal);
  const parts = /^(?:\w+:\/\/)?(?:[^@/]+@)?([^:/]+)(?::\d+)?[:/]+(.+?)(?:\.git)?\/?$/.exec(stdout.trim());
  return parts && /github/i.test(parts[1]) ? parts[2].toLowerCase() : null;
}

export const isOnGitHub = async (app: string, signal: AbortSignal): Promise<boolean> =>
  (await repositoryOf(app, signal)) !== null;

/** 앱의 `main`이에요. GitHub에 있는 앱이면 마지막으로 받은 GitHub의 `main`이에요. */
export const mainOf = async (app: string, signal: AbortSignal): Promise<string> =>
  (await isOnGitHub(app, signal)) ? GITHUB_MAIN : LOCAL_MAIN;

/** GitHub에 있는 앱이면 새로 받은 뒤의 `main`이에요. */
export async function latestMain(app: string, signal: AbortSignal): Promise<string> {
  if (!(await isOnGitHub(app, signal))) return LOCAL_MAIN;
  await fetch(app, 'main', signal);
  return GITHUB_MAIN;
}

/** GitHub에 올라가 있는 `branch`를 받아요. 올라가 있지 않으면 없어요. */
export async function theirBranch(
  app: string,
  branch: string,
  signal: AbortSignal,
): Promise<string | undefined> {
  if (!(await isOnGitHub(app, signal))) return undefined;
  if (!(await must(['git', 'ls-remote', 'origin', `refs/heads/${branch}`], app, signal))) return undefined;
  await fetch(app, branch, signal);
  return `refs/remotes/origin/${branch}`;
}

/** 다 만든 뒤에야 합칠 수 없는 것을 알지 않게, 만들기 전에 이 Mac의 로그인과 권한을 봐요. */
export async function assertCanMerge(app: string, signal: AbortSignal): Promise<void> {
  const asked = ['gh', 'repo', 'view', '--json', 'viewerPermission,mergeCommitAllowed'];
  const { ok, stdout, tail } = await run(asked, app, signal).catch(() => {
    signal.throwIfAborted();
    throw new Error(
      'PR을 만들려면 연결한 Mac에 GitHub CLI가 있어야 해요. 설치하고 `gh auth login`으로 로그인해 주세요.',
    );
  });
  if (!ok)
    throw new Error(
      `연결한 Mac에서 앱의 GitHub 저장소를 열지 못했어요. \`gh auth login\`으로 로그인해 주세요.\n${tail}`,
    );
  const { viewerPermission, mergeCommitAllowed } = JSON.parse(stdout) as {
    viewerPermission: string;
    mergeCommitAllowed: boolean;
  };
  if (!['ADMIN', 'MAINTAIN', 'WRITE'].includes(viewerPermission))
    throw new Error(
      '연결한 Mac의 GitHub 계정에 앱 저장소의 쓰기 권한이 없어요. 저장소의 관리자에게 쓰기 권한을 요청해 주세요.',
    );
  if (!mergeCommitAllowed)
    throw new Error('앱의 GitHub 저장소 설정에서 `Allow merge commits`를 켜야 PR을 합칠 수 있어요.');
}

/** `commit`을 `branch`로 올리고 PR을 열거나 고쳐 적은 뒤 그 주소를 돌려줘요. */
export async function openPull(
  app: string,
  branch: string,
  commit: string,
  { title, body }: PullText,
  signal: AbortSignal,
): Promise<string> {
  // 앱의 훅은 푸시할 때 검사를 처음부터 다시 돌려요. 방금 통과한 커밋이라 돌리지 않아요.
  const push = ['git', 'push', '--quiet', '--no-verify', 'origin', `${commit}:refs/heads/${branch}`];
  await step('GitHub에 브랜치를 푸시하지 못했어요.', push, app, signal);
  const find = ['gh', 'pr', 'list', '--head', branch, '--base', 'main', '--json', 'number,url'];
  const [found] = JSON.parse(await must(find, app, signal)) as { number: number; url: string }[];
  if (found) {
    const edit = ['gh', 'api', '--silent', '-X', 'PATCH', `repos/{owner}/{repo}/pulls/${found.number}`];
    const text = ['-f', `title=${title}`, '-f', `body=${body}`];
    await step('PR의 제목과 설명을 수정하지 못했어요.', [...edit, ...text], app, signal);
    return found.url;
  }
  const create = ['gh', 'pr', 'create', '--head', branch, '--base', 'main', '--title', title, '--body', body];
  const { ok, stdout, tail } = await run(create, app, signal);
  if (!ok) throw new Error(`PR을 만들지 못했어요.\n${tail}`);
  return stdout.trim();
}

/** 이미 합친 `branch`의 PR이에요. */
export async function mergedPull(
  app: string,
  branch: string,
  signal: AbortSignal,
): Promise<string | undefined> {
  const find = ['gh', 'pr', 'list', '--head', branch, '--state', 'merged', '--json', 'url'];
  const [found] = JSON.parse(await must(find, app, signal)) as { url: string }[];
  return found?.url;
}

/** 열린 PR이 있으면 GitHub이 함께 닫아요. */
export async function deleteTheirBranch(app: string, branch: string, signal: AbortSignal): Promise<void> {
  if (!(await isOnGitHub(app, signal))) return;
  await run(['git', 'push', '--quiet', '--no-verify', 'origin', '--delete', branch], app, signal);
}

async function fetch(app: string, branch: string, signal: AbortSignal): Promise<void> {
  const refs = `+refs/heads/${branch}:refs/remotes/origin/${branch}`;
  const before = last.get(app);
  const fetched = (async () => {
    await before?.catch(() => {});
    return run(['git', 'fetch', '--quiet', '--no-tags', 'origin', refs], app, signal);
  })();
  last.set(app, fetched);
  const { ok, tail } = await fetched;
  if (!ok) throw new Error(`GitHub에서 앱의 \`${branch}\` 브랜치를 가져오지 못했어요.\n${tail}`);
}

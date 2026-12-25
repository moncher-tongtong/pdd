import { existsSync, rmSync } from 'node:fs';
import { must, run, UNHOOKED } from './command.js';
import { bringLocalSettings } from './git-app-workspace.js';
import { latestMain } from './github.js';

/**
 * 대화하고 글을 정리하는 에이전트가 볼 `copy`를 앱의 `main`으로 맞춰요. 저장소에 올린 파일만 있어서, 앱 폴더의
 * `mise.local.toml`이나 `.env`는 에이전트에게 닿지 않아요.
 */
export async function refreshReadingCopy(app: string, copy: string, signal: AbortSignal): Promise<void> {
  const { ok, stdout } = await run(
    ['git', 'rev-parse', '--quiet', '--verify', await latestMain(app, signal)],
    app,
    signal,
  );
  if (!ok) throw new Error('앱 폴더의 `main` 브랜치에 커밋이 있어야 AI가 앱을 읽을 수 있어요.');
  // 사본이 앞서 이었던 저장소의 것일 수도 있어서, 이름이 아니라 지금 앱의 커밋으로 맞춰요.
  await checkOut(app, copy, stdout.trim(), signal);
}

/** 앱 저장소의 사본 `copy`를 `commit`으로 맞춰요. 없으면 만들어요. */
export async function checkOut(
  app: string,
  copy: string,
  commit: string,
  signal: AbortSignal,
): Promise<void> {
  // `.git`을 짚어 주지 않으면, 사본에 폴더만 남았을 때 git이 위쪽 폴더의 저장소를 찾아 거기서 사람이 고치던 것을 지워요.
  const reset = [...UNHOOKED, '--git-dir=.git', 'checkout', '--quiet', '--force', '--detach', commit];
  if (existsSync(copy) && (await run(reset, copy, signal)).ok) return;
  // 앱 저장소를 옮기면 사본이 저장소를 찾지 못해요.
  rmSync(copy, { recursive: true, force: true });
  // 만들다 꺼진 사본은 git이 잠가 둬서 `--force`를 두 번 줘야 그 자리에 다시 만들어요.
  const add = [...UNHOOKED, 'worktree', 'add', '--quiet', '--force', '--force', '--detach', copy, commit];
  await must(add, app, signal);
}

/** 배포할 `commit`을 `copy`에 열고 앱의 도구를 받아요. 사람이 합친 것만 내놓게 `main`에 없는 커밋은 열지 않아요. */
export async function openRelease(
  app: string,
  copy: string,
  commit: string,
  signal: AbortSignal,
): Promise<void> {
  const main = await latestMain(app, signal);
  if (!(await run(['git', 'merge-base', '--is-ancestor', commit, main], app, signal)).ok)
    throw new Error(
      '연결한 Mac의 앱 폴더에 있는 `main`에 배포할 커밋이 없어요. 앱 폴더의 `main`을 최신으로 업데이트해 주세요.',
    );
  await checkOut(app, copy, commit, signal);
  bringLocalSettings(app, copy);
  await must(['mise', 'trust'], copy, signal);
  await must(['mise', 'install'], copy, signal);
}

import { existsSync, rmSync } from 'node:fs';
import { must, run } from './command.js';

const MAIN = 'refs/heads/main';

/** 앱의 git 훅이 `.env` 같은 것을 새 사본에 옮겨 두기도 해요. */
const GIT = ['git', '-c', 'core.hooksPath=/dev/null'];

/**
 * 대화하고 글을 정리하는 에이전트가 볼 `copy`를 앱의 `main`으로 맞춰요. 저장소에 올린 파일만 있어서, 앱 폴더의
 * `mise.local.toml`이나 `.env`는 에이전트에게 닿지 않아요.
 */
export async function refreshReadingCopy(app: string, copy: string, signal: AbortSignal): Promise<void> {
  if (!(await run(['git', 'rev-parse', '--quiet', '--verify', MAIN], app, signal)).ok)
    throw new Error('앱 폴더의 `main` 브랜치에 커밋이 있어야 AI가 앱을 읽을 수 있어요.');
  await checkOut(app, copy, MAIN, signal);
}

/** 앱 저장소의 사본 `copy`를 `commit`으로 맞춰요. 없으면 만들어요. */
export async function checkOut(
  app: string,
  copy: string,
  commit: string,
  signal: AbortSignal,
): Promise<void> {
  // `.git`을 짚어 주지 않으면, 사본에 폴더만 남았을 때 git이 위쪽 폴더의 저장소를 찾아 거기서 사람이 고치던 것을 지워요.
  const reset = [...GIT, '--git-dir=.git', 'checkout', '--quiet', '--force', '--detach', commit];
  if (existsSync(copy) && (await run(reset, copy, signal)).ok) return;
  // 앱 저장소를 옮기면 사본이 저장소를 찾지 못해요.
  rmSync(copy, { recursive: true, force: true });
  await must([...GIT, 'worktree', 'add', '--quiet', '--force', '--detach', copy, commit], app, signal);
}

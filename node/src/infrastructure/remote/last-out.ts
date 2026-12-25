import { must, run } from '../workspace/command.js';

/**
 * `ref`에 적힌 커밋이 `commit`보다 나중 것인지예요.
 *
 * 서버를 백업으로 되돌리면 서버는 그 뒤에 내보낸 것을 몰라서, 이미 나간 것보다 오래된 것을 다시 내보내려 해요.
 */
export async function isOutdated(
  app: string,
  ref: string,
  commit: string,
  signal: AbortSignal,
): Promise<boolean> {
  const { ok, stdout } = await run(['git', 'rev-parse', '--quiet', '--verify', ref], app, signal);
  const last = stdout.trim();
  if (!ok || last === commit) return false;
  return (await run(['git', 'merge-base', '--is-ancestor', commit, last], app, signal)).ok;
}

/** 마지막으로 내보낸 커밋을 앱 저장소에 적어요. */
export async function keepOut(app: string, ref: string, commit: string, signal: AbortSignal): Promise<void> {
  await must(['git', 'update-ref', ref, commit], app, signal);
}

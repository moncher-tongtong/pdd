import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';

/** 명령을 따로 묶어 띄워서 `signal`이 오면 xcodebuild처럼 그 명령이 띄운 것까지 함께 끊어요. */
export function spawnGroup(
  command: string,
  args: string[],
  cwd: string,
  signal: AbortSignal,
): ChildProcessWithoutNullStreams {
  signal.throwIfAborted();
  const child = spawn(command, args, { cwd, detached: true });
  const kill = (): void => {
    if (child.pid) process.kill(-child.pid, 'SIGTERM');
  };
  signal.addEventListener('abort', kill);
  child.once('close', () => signal.removeEventListener('abort', kill));
  return child;
}

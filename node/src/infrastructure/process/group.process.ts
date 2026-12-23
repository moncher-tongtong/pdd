import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';

const living = new Set<number>();

function end(pid: number): void {
  living.delete(pid);
  try {
    process.kill(-pid, 'SIGTERM');
  } catch {
    // 꺼졌다는 것을 전해 듣기 전에 이미 꺼졌어요.
  }
}

// 따로 묶은 것은 서버가 꺼져도 저절로 꺼지지 않아요.
process.on('exit', () => living.forEach(end));

/** 명령을 따로 묶어 띄워서 `signal`이 오면 xcodebuild처럼 그 명령이 띄운 것까지 함께 끊어요. */
export function spawnGroup(
  command: string,
  args: string[],
  cwd: string,
  signal: AbortSignal,
): ChildProcessWithoutNullStreams {
  signal.throwIfAborted();
  const child = spawn(command, args, { cwd, detached: true });
  const { pid } = child;
  // 띄우지 못했으면 pid가 없고, 까닭은 `error`로 와요.
  if (!pid) return child;
  const kill = (): void => end(pid);
  living.add(pid);
  signal.addEventListener('abort', kill);
  child.once('close', () => {
    living.delete(pid);
    signal.removeEventListener('abort', kill);
  });
  return child;
}

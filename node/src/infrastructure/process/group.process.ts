import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { Writable } from 'node:stream';

/**
 * 따로 묶은 것은 띄운 프로그램이 꺼져도 저절로 꺼지지 않아요. 그 프로그램이 어떻게 꺼지든 입력이 닫히니, 그때 마지막으로
 * 들은 묶음을 모두 끊어요.
 */
const GUARD = `while read -r now; do living=$now; done
for pid in $living; do kill -s TERM -- "-$pid"; done`;

const living = new Set<number>();
let guard: Writable | undefined;

function tellGuard(): void {
  guard ??= startGuard();
  guard.write(`${[...living].join(' ')}\n`);
}

function startGuard(): Writable {
  const child = spawn('/bin/sh', ['-c', GUARD], { detached: true, stdio: ['pipe', 'ignore', 'ignore'] });
  child.unref();
  return child.stdin;
}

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
  const kill = (): void => {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      // 꺼졌다는 것을 전해 듣기 전에 이미 꺼졌어요.
    }
  };
  living.add(pid);
  tellGuard();
  signal.addEventListener('abort', kill);
  child.once('close', () => {
    living.delete(pid);
    tellGuard();
    signal.removeEventListener('abort', kill);
  });
  return child;
}

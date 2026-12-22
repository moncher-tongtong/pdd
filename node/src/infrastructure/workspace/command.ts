import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';

/** 에이전트나 빌드가 멈춰 있어도 다음 요청이 막히지 않게 끊는 시간이에요. */
const TIMEOUT_MS = 90 * 60_000;

/** 까닭으로 보여 줄 만큼만 남기는 출력의 끝부분이에요. */
const TAIL = 4000;

export interface Place {
  cwd: string;
  /** 명령과 출력을 이어 적는 파일이에요. */
  log: string;
  signal?: AbortSignal;
}

export interface Ran {
  ok: boolean;
  stdout: string;
  /** stdout과 stderr를 나온 순서대로 이은 것의 끝부분이에요. */
  tail: string;
}

/** 명령이 띄운 xcodebuild 같은 자식까지 함께 끊으려고 프로세스 그룹을 따로 만들어요. */
export async function run([command, ...args]: string[], { cwd, log, signal }: Place): Promise<Ran> {
  signal?.throwIfAborted();
  appendFileSync(log, `\n$ ${[command, ...args].join(' ')}\n`);
  const child = spawn(command, args, { cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const stdout: Buffer[] = [];
  const all: Buffer[] = [];
  child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk: Buffer) => {
      all.push(chunk);
      appendFileSync(log, chunk);
    });
  }
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  const ended = AbortSignal.any(signal ? [signal, limit] : [limit]);
  const kill = (): void => {
    if (child.pid) process.kill(-child.pid, 'SIGTERM');
  };
  ended.addEventListener('abort', kill);
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    });
    if (signal?.aborted) throw new Error('멈췄어요');
    if (limit.aborted) throw new Error(`${command}가 너무 오래 걸려서 끊었어요`);
    return {
      ok: code === 0,
      stdout: Buffer.concat(stdout).toString(),
      tail: Buffer.concat(all).toString().slice(-TAIL).trim(),
    };
  } finally {
    ended.removeEventListener('abort', kill);
  }
}

/** 실패하면 안 되는 명령을 돌려 stdout을 돌려줘요. */
export async function must(command: string[], place: Place): Promise<string> {
  const { ok, stdout, tail } = await run(command, place);
  if (!ok) throw new Error(`명령이 실패했어요: ${command.join(' ')}\n${tail}`);
  return stdout;
}

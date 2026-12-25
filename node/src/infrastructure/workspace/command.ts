import { spawnGroup } from '../process/group.process.js';

const TIMEOUT_MS = 60 * 60_000;

/**
 * 앱의 훅을 돌리지 않는 git이에요. 훅은 `.env` 같은 것을 새 사본에 옮겨 두기도 하고, 훅이 실패하면 파일을 다 되돌린 git도
 * 실패한 것으로 끝나요.
 */
export const UNHOOKED = ['git', '-c', 'core.hooksPath=/dev/null'];

/** 까닭으로 보여 줄 만큼만 남기는 출력의 끝부분이에요. 앱의 검사는 여러 가지가 한꺼번에 걸려서 4000자로는 앞의 것이 잘려요. */
const TAIL = 12_000;

interface Ran {
  ok: boolean;
  stdout: string;
  /** stdout과 stderr를 나온 순서대로 이은 것의 끝부분이에요. 돌린 폴더 안의 경로는 짧게 적어요. */
  tail: string;
}

export async function run([command, ...args]: string[], cwd: string, signal: AbortSignal): Promise<Ran> {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  const child = spawnGroup(command, args, cwd, AbortSignal.any([signal, limit]));
  const stdout: Buffer[] = [];
  const all: Buffer[] = [];
  child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk: Buffer) => all.push(chunk));
  child.stdin.end();
  const code = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  signal.throwIfAborted();
  if (limit.aborted) throw new Error(`\`${command} ${args.join(' ')}\` 실행이 1시간을 넘어서 중단했어요.`);
  return {
    ok: code === 0,
    stdout: Buffer.concat(stdout).toString(),
    tail: Buffer.concat(all).toString().replaceAll(`${cwd}/`, '').slice(-TAIL).trim(),
  };
}

/** 사람이 시킨 일이 실패하면 `problem`과 출력을 까닭으로 던져요. */
export async function step(
  problem: string,
  command: string[],
  cwd: string,
  signal: AbortSignal,
): Promise<void> {
  const { ok, tail } = await run(command, cwd, signal);
  if (!ok) throw new Error(`${problem}\n${tail}`);
}

/** 실패하면 안 되는 명령을 돌려 stdout을 돌려줘요. */
export async function must(command: string[], cwd: string, signal: AbortSignal): Promise<string> {
  const { ok, stdout, tail } = await run(command, cwd, signal);
  if (!ok) throw new Error(`명령이 실패했어요: ${command.join(' ')}\n${tail}`);
  return stdout;
}

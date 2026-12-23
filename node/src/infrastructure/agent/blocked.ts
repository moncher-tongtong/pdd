import { homedir } from 'node:os';
import { run } from '../workspace/command.js';

/** 이 컴퓨터를 켠 뒤 처음 띄우는 명령은 답하는 데 5초쯤 걸리기도 해요. */
const TIMEOUT_MS = 20_000;

/** 로그인했는지 묻는 명령을 돌려서 지금 쓸 수 없으면 그 까닭을 돌려줘요. 로그인했으면 0으로 끝나는 명령이어야 해요. */
export async function blocked(
  status: string[],
  { missing, signedOut }: { missing: string; signedOut: string },
): Promise<string | undefined> {
  try {
    const { ok } = await run(status, homedir(), AbortSignal.timeout(TIMEOUT_MS));
    return ok ? undefined : signedOut;
  } catch {
    return missing;
  }
}

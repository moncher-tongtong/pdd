import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

/**
 * 띄운 명령이 한 줄에 하나씩 내놓는 JSON을 꺼질 때까지 읽고, stderr에 남긴 말을 돌려줘요. 띄우지 못했으면
 * `missing`으로 던져요.
 */
export async function readLines<Said>(
  child: ChildProcessWithoutNullStreams,
  missing: string,
  onSaid: (said: Said) => void,
): Promise<string> {
  // 건넨 말을 읽기 전에 끝나면 나는 오류예요. 까닭은 stderr로 알려요.
  child.stdin.on('error', () => {});
  try {
    await once(child, 'spawn');
  } catch {
    throw new Error(missing);
  }
  const closed = once(child, 'close');
  let complaint = '';
  child.stderr.on('data', (chunk: Buffer) => (complaint += chunk.toString()));
  for await (const line of createInterface({ input: child.stdout })) onSaid(JSON.parse(line) as Said);
  await closed;
  return complaint.trim();
}

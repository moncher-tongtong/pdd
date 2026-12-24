import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Server } from '../commands/serve.command.js';
import { home } from '../place.js';

/** 떠 있는 서버가 자기 주소와 열쇠를 적어 두는 파일이에요. 데이터와 같은 폴더에 둬요. */
const FILE = join(home().path, 'server.json');

/** 이 컴퓨터의 데이터를 쓰면서 떠 있는 서버예요. 둘이 함께 쓰면 만들던 일을 서로 몰라서 하나만 띄워요. */
export async function runningServer(): Promise<Server | undefined> {
  try {
    const server = JSON.parse(readFileSync(FILE, 'utf8')) as Server;
    const response = await fetch(`${server.url}/api/session`, { signal: AbortSignal.timeout(2000) });
    if (((await response.json()) as { state?: string }).state) return server;
  } catch {
    // 띄운 적이 없거나, 파일을 지우지 못하고 꺼졌어요.
  }
  rmSync(FILE, { force: true });
  return undefined;
}

/** 꺼질 때까지 적어 둬요. 함께 띄운 다른 서버가 먼저 적었으면 실패해요. */
export function announce(server: Server): void {
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(server), { flag: 'wx', mode: 0o600 });
  process.once('exit', () => rmSync(FILE, { force: true }));
}

/**
 * 앱 저장소를 맡기고 그 프로젝트의 주소를 돌려줘요. 스캐너를 직접 돌리면 여기로 보내요.
 *
 * 보관한 프로젝트의 폴더면 맡지 않고, 그 까닭과 서버의 주소를 돌려줘요.
 */
export async function registered(
  { url, key }: Server,
  folder: string,
): Promise<{ at: string; archived?: string }> {
  const response = await fetch(`${url}/api/projects`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder: resolve(folder) }),
  });
  const { id, message } = (await response.json()) as { id?: string; message?: string };
  if (response.status === 409) return { at: url, archived: message };
  if (!id) throw new Error(message);
  return { at: `${url}/projects/${id}` };
}

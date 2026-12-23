import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

/** 떠 있는 서버가 자기 주소를 적어 두는 파일이에요. 데이터와 같은 폴더에 둬요. */
const FILE = join(homedir(), '.pdd', basename(process.cwd()), 'server.json');

interface Server {
  url: string;
  folder: string;
}

/** 이 폴더의 데이터를 쓰면서 떠 있는 서버예요. 둘이 함께 쓰면 만들던 일을 서로 몰라서 하나만 띄워요. */
export async function runningServer(): Promise<Server | undefined> {
  try {
    const server = JSON.parse(readFileSync(FILE, 'utf8')) as Server;
    const response = await fetch(`${server.url}/api/session`, { signal: AbortSignal.timeout(2000) });
    const { project } = (await response.json()) as { project: string };
    return project === basename(process.cwd()) ? server : undefined;
  } catch {
    // 띄운 적이 없거나, 파일을 지우지 못하고 꺼졌어요.
    return undefined;
  }
}

/** 꺼질 때까지 주소를 적어 둬요. */
export function announce(url: string): void {
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify({ url, folder: process.cwd() } satisfies Server));
  process.once('exit', () => rmSync(FILE, { force: true }));
}

import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { brokenCalls } from '../utils/api-change.util.js';
import type { OpenApi } from '../utils/api-change.util.js';
import { usage } from './usage.js';

export async function compatible(args: string[]): Promise<number> {
  const { positionals } = parseArgs({ args, allowPositionals: true });
  if (positionals.length !== 2) return usage();
  const [before, after] = await Promise.all(
    positionals.map(async (path) => JSON.parse(await readFile(path, 'utf8')) as OpenApi),
  );
  const problems = brokenCalls(before, after);
  if (!problems.length) return 0;
  console.error(
    `이미 배포한 앱에서 깨지는 곳 ${problems.length}개. 예전 요청은 그대로 두고 새 요청을 더하거나, 없어도 되는 칸으로 더해요`,
  );
  for (const problem of problems) console.error(`  ${problem}`);
  return 1;
}

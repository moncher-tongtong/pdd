import { parseArgs } from 'node:util';
import { usage } from './usage.js';

export async function check(args: string[]): Promise<number> {
  const [definition, structure, ...extra] = parseArgs({ args, allowPositionals: true }).positionals;
  if (!definition || extra.length) return usage();
  const command = await import('../commands/check.command.js');
  const problems = await command.check(definition, structure);
  if (!problems.length) {
    console.log(`${definition}: 코드와 맵이 맞아요`);
    return 0;
  }
  console.error(`${definition}: 문제 ${problems.length}개`);
  for (const problem of problems) console.error(`  ${problem}`);
  return 1;
}

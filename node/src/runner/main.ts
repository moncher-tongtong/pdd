import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { look } from './folder.js';
import { Runner } from './runner.js';
import type { Order } from './runner.js';

const {
  values,
  positionals: [command, folder],
} = parseArgs({
  options: {
    copies: { type: 'string', default: join(homedir(), '.pdd', 'copies') },
    keys: { type: 'string', default: join(homedir(), '.pdd', 'keys') },
  },
  allowPositionals: true,
});

/** 표준 출력은 앱이 읽어요. 사람이 볼 것은 표준 오류에 적어요. */
const print = (line: object): void => console.log(JSON.stringify(line));

if (command === 'look') print(look(folder));
else {
  const runner = new Runner(resolve(values.copies), resolve(values.keys), print);
  createInterface({ input: process.stdin })
    .on('line', (line) => runner.follow(JSON.parse(line) as Order))
    .once('close', () => runner.close());
  await runner.run();
  process.exit();
}

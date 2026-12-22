#!/usr/bin/env node
import { parseArgs } from 'node:util';

const USAGE = `쓰는 법:
  pdd serve [--port 3000] [--host 127.0.0.1]   맵을 보여 주는 서버를 띄워요
  pdd check <제품 정의> [구조]                 코드와 맵이 맞는지 봐요. 구조를 주지 않으면 표준 입력에서 읽어요
  pdd openapi                                  서버가 받고 내놓는 것을 OpenAPI로 적어 내놓아요`;

const [command, ...rest] = process.argv.slice(2);
if (command === 'serve') {
  const { values } = parseArgs({
    args: rest,
    options: { port: { type: 'string', default: '3000' }, host: { type: 'string', default: '127.0.0.1' } },
  });
  const { serve } = await import('./commands/serve.command.js');
  await serve(Number(values.port), values.host);
} else if (command === 'check' && rest.length >= 1 && rest.length <= 2) {
  const { check } = await import('./commands/check.command.js');
  const problems = await check(rest[0], rest[1]);
  if (problems.length) {
    console.error(`${rest[0]}: 문제 ${problems.length}개`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exitCode = 1;
  } else {
    console.log(`${rest[0]}: 코드와 맵이 맞아요`);
  }
} else if (command === 'openapi' && !rest.length) {
  const { openapi } = await import('./commands/openapi.command.js');
  console.log(JSON.stringify(await openapi(), null, 2));
} else {
  console.error(USAGE);
  process.exitCode = 2;
}

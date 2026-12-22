#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { localPackage, OWN_PACKAGE } from './app-repo/local.js';

const USAGE = `쓰는 법:
  pdd init [--platform swift] [--name <이름>] [--bundle <번들 ID>] [--no-install]
                                               빈 폴더에 PDD로 만드는 앱의 뼈대를 깔아요
  pdd start                                    워크스페이스를 만들고 맵 서버를 띄워 브라우저에 맵을 열어요
  pdd serve [--port 3000] [--host 127.0.0.1]   맵을 보여 주는 서버를 띄워요
  pdd check <제품 정의> [구조]                 코드와 맵이 맞는지 봐요. 구조를 주지 않으면 표준 입력에서 읽어요
  pdd openapi                                  서버가 받고 내놓는 것을 OpenAPI로 적어 내놓아요`;

const args = process.argv.slice(2);
const [command, ...rest] = args;
const local = localPackage(process.cwd());
const runsAppPinnedVersion = command !== 'init' && local !== undefined && local !== OWN_PACKAGE;

if (runsAppPinnedVersion) {
  const { status } = spawnSync(process.execPath, [join(local, 'dist', 'main.js'), ...args], {
    stdio: 'inherit',
  });
  process.exitCode = status ?? 1;
} else if (command === 'init') {
  const { values } = parseArgs({
    args: rest,
    allowNegative: true,
    options: {
      platform: { type: 'string', default: 'swift' },
      name: { type: 'string' },
      bundle: { type: 'string' },
      install: { type: 'boolean', default: true },
    },
  });
  const { initAppRepo } = await import('./app-repo/init.js');
  process.exitCode = await initAppRepo(process.cwd(), values);
} else if (command === 'start' && !rest.length) {
  if (local) {
    process.exitCode = spawnSync('mise', ['run', 'start'], { stdio: 'inherit' }).status ?? 1;
  } else {
    console.error(
      '이 폴더에 앱이 받은 PDD가 없어요. 앱 저장소 루트에서 `mise exec -- npm install`을 돌린 뒤 다시 해요.',
    );
    process.exitCode = 1;
  }
} else if (command === 'serve') {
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

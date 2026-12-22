#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { appName, init, run, steps } from './init.js';

const USAGE = `쓰는 법:
  pdd-init [--platform swift] [--name <이름>] [--bundle <번들 ID>] [--no-install]
                                               빈 폴더에 PDD로 만드는 앱의 뼈대를 깔아요`;

const { values } = parseArgs({
  allowNegative: true,
  options: {
    platform: { type: 'string', default: 'swift' },
    name: { type: 'string' },
    bundle: { type: 'string' },
    install: { type: 'boolean', default: true },
  },
});
const into = process.cwd();
const name = values.name ?? appName(into);
if (values.platform !== 'swift') {
  console.error(USAGE);
  process.exitCode = 2;
} else if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
  console.error(`앱 이름으로 쓸 수 없어요: "${name}". --name에 대문자로 시작하는 영문 이름을 줘요.`);
  process.exitCode = 2;
} else {
  const version = (await readFile(join(import.meta.dirname, 'VERSION'), 'utf8')).trim();
  const bundle = values.bundle ?? `com.example.${name.toLowerCase()}`;
  const scaffold = await init(join(import.meta.dirname, 'template', values.platform), into, {
    name,
    bundle,
    version,
  });
  console.log(`${name}(${bundle})의 뼈대를 깔았어요. 적은 파일 ${scaffold.written.length}개`);
  if (scaffold.kept.length) {
    console.log(`이미 있어서 그대로 둔 파일 ${scaffold.kept.length}개`);
    for (const path of scaffold.kept) console.log(`  ${path}`);
  }
  const commands = steps(into, version);
  const left = values.install ? run(commands, into) : commands;
  if (left.length) {
    console.log(values.install ? '여기서 멈췄어요. 고친 뒤에 이어서 돌려요.' : '이어서 돌려요.');
    for (const command of left) console.log(`  ${command.join(' ')}`);
    process.exitCode = values.install ? 1 : 0;
  }
  console.log('다 되면 `mise start`로 워크스페이스를 만들고 맵을 열어요.');
}

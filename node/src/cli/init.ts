import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import * as scaffold from './scaffold.js';
import { fetchTemplate } from './template.js';

const MANIFEST = join(import.meta.dirname, '..', 'package.json');

export async function init(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    allowNegative: true,
    options: {
      platform: { type: 'string', default: 'mac' },
      name: { type: 'string' },
      bundle: { type: 'string' },
      template: { type: 'string' },
      install: { type: 'boolean', default: true },
    },
  });
  const into = process.cwd();
  const name = values.name ?? scaffold.appName(into);
  if (!scaffold.isPlatform(values.platform)) {
    console.error(`만들 수 없는 플랫폼이에요: "${values.platform}". --platform에 mac이나 ios를 줘요.`);
    return 2;
  }
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
    console.error(`앱 이름으로 쓸 수 없어요: "${name}". --name에 대문자로 시작하는 영문 이름을 줘요.`);
    return 2;
  }
  const { version } = JSON.parse(await readFile(MANIFEST, 'utf8')) as { version: string };
  const bundle = values.bundle ?? `com.example.${name.toLowerCase()}`;
  const template = values.template ?? fetchTemplate(version);
  if (!template) {
    console.error(`v${version}의 템플릿을 받지 못했어요. 네트워크를 확인하고 다시 해요.`);
    return 1;
  }
  const { written, kept } = await scaffold.init(template, into, {
    platform: values.platform,
    name,
    bundle,
    version,
  });
  console.log(`${name}(${bundle})의 뼈대를 깔았어요. 적은 파일 ${written.length}개`);
  if (kept.length) {
    console.log(`이미 있어서 그대로 둔 파일 ${kept.length}개`);
    for (const path of kept) console.log(`  ${path}`);
  }
  const commands = scaffold.steps(into, version);
  const left = values.install ? scaffold.run(commands, into) : commands;
  if (left.length) {
    console.log(values.install ? '여기서 멈췄어요. 고친 뒤에 이어서 돌려요.' : '이어서 돌려요.');
    for (const command of left) console.log(`  ${command.join(' ')}`);
  }
  console.log('다 되면 `mise run start`로 Xcode 워크스페이스를 열어요.');
  return values.install && left.length ? 1 : 0;
}

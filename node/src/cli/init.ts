import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { OWN_PACKAGE } from './local.js';
import * as scaffold from './scaffold.js';
import { fetchTemplate } from './template.js';

export async function init(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    allowNegative: true,
    options: {
      platform: { type: 'string', default: 'swift' },
      name: { type: 'string' },
      bundle: { type: 'string' },
      template: { type: 'string' },
      install: { type: 'boolean', default: true },
    },
  });
  const into = process.cwd();
  const name = values.name ?? scaffold.appName(into);
  if (values.platform !== 'swift') {
    console.error(`아직 만들 수 없는 플랫폼이에요: "${values.platform}". 지금은 swift만 돼요.`);
    return 2;
  }
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
    console.error(`앱 이름으로 쓸 수 없어요: "${name}". --name에 대문자로 시작하는 영문 이름을 줘요.`);
    return 2;
  }
  const { version } = JSON.parse(await readFile(join(OWN_PACKAGE, 'package.json'), 'utf8')) as {
    version: string;
  };
  const bundle = values.bundle ?? `com.example.${name.toLowerCase()}`;
  const template = values.template ?? fetchTemplate(values.platform, version);
  if (!template) {
    console.error(`v${version}의 템플릿을 받지 못했어요. 네트워크를 확인하고 다시 해요.`);
    return 1;
  }
  const { written, kept } = await scaffold.init(template, into, { name, bundle, version });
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
  console.log('다 되면 `pdd start`로 Xcode 워크스페이스와 맵을 열어요.');
  return values.install && left.length ? 1 : 0;
}

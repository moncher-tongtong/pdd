import { spawnSync } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { OWN_PACKAGE } from './local.js';

export interface Names {
  /** 앱과 Xcode 프로젝트의 이름이에요. Swift 타입 이름으로 쓸 수 있어야 해요. */
  name: string;
  /** 번들 ID의 앞부분이에요. */
  bundle: string;
  /** 앱 저장소가 받을 PDD의 버전이에요. */
  version: string;
}

export interface Scaffold {
  written: string[];
  /** 이미 있어서 건드리지 않은 파일이에요. */
  kept: string[];
}

/** 폴더 이름을 앱 이름으로 바꿔요. `my-shop`은 `MyShop`이 돼요. */
export function appName(folder: string): string {
  return basename(folder)
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('');
}

/**
 * 템플릿의 파일을 앱 저장소에 적어요. 이미 있는 파일은 덮어쓰지 않아요.
 *
 * 템플릿의 이름 `dot-x`는 `.x`로, `x.tmpl`은 `x`로 적어요. npm과 mise가 템플릿을 설정으로 읽지 않게 하려고
 * 그렇게 둬요.
 */
export async function init(template: string, into: string, names: Names): Promise<Scaffold> {
  const fill = (text: string): string =>
    text
      .replaceAll('__NAME__', names.name)
      .replaceAll('__BUNDLE__', names.bundle)
      .replaceAll('__PDD_VERSION__', names.version);
  const scaffold: Scaffold = { written: [], kept: [] };
  const entries = await readdir(template, { recursive: true, withFileTypes: true });
  for (const entry of entries.filter((entry) => entry.isFile())) {
    const source = join(entry.parentPath, entry.name);
    const path = fill(source.slice(template.length + 1))
      .replace(/^dot-/, '.')
      .replace(/\.tmpl$/, '');
    const target = join(into, path);
    await mkdir(dirname(target), { recursive: true });
    try {
      await writeFile(target, fill(await readFile(source, 'utf8')), { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      scaffold.kept.push(path);
      continue;
    }
    scaffold.written.push(path);
  }
  scaffold.written.sort();
  scaffold.kept.sort();
  return scaffold;
}

/**
 * 적은 뒤에 차례로 돌릴 명령이에요. git 저장소가 아니면 `git init`부터 해요. 마지막에 이 버전의 Claude 플러그인을
 * 프로젝트 설정에 깔아요.
 */
export function steps(into: string, version: string): string[][] {
  const inRepository = spawnSync('git', ['rev-parse', '--git-dir'], { cwd: into }).status === 0;
  return [
    ...(inRepository ? [] : [['git', 'init']]),
    ['mise', 'trust'],
    ['mise', 'install'],
    ['mise', 'exec', '--', 'npm', 'install'],
    [
      'claude',
      'plugin',
      'marketplace',
      'add',
      `moncher-tongtong/pdd#v${version}`,
      '--scope',
      'project',
      '--sparse',
      '.claude-plugin',
      'plugins',
    ],
    ['claude', 'plugin', 'install', 'pdd-swift@pdd', '--scope', 'project'],
  ];
}

/** 명령을 차례로 돌려요. 하나가 실패하면 멈추고 그 명령부터 남은 명령을 돌려줘요. */
export function run(commands: string[][], into: string): string[][] {
  for (const [index, [command, ...args]] of commands.entries()) {
    console.log(`$ ${[command, ...args].join(' ')}`);
    if (spawnSync(command, args, { cwd: into, stdio: 'inherit' }).status !== 0) return commands.slice(index);
  }
  return [];
}

export interface InitOptions {
  platform: string;
  name?: string;
  bundle?: string;
  install: boolean;
}

/** `pdd init`이에요. 뼈대를 적고 설치 명령을 돌린 뒤 프로세스가 끝날 코드를 돌려줘요. */
export async function initAppRepo(into: string, options: InitOptions): Promise<number> {
  const name = options.name ?? appName(into);
  if (options.platform !== 'swift') {
    console.error(`아직 만들 수 없는 플랫폼이에요: "${options.platform}". 지금은 swift만 돼요.`);
    return 2;
  }
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
    console.error(`앱 이름으로 쓸 수 없어요: "${name}". --name에 대문자로 시작하는 영문 이름을 줘요.`);
    return 2;
  }
  const { version } = JSON.parse(await readFile(join(OWN_PACKAGE, 'package.json'), 'utf8')) as {
    version: string;
  };
  const bundle = options.bundle ?? `com.example.${name.toLowerCase()}`;
  const scaffold = await init(join(OWN_PACKAGE, 'dist', 'template', options.platform), into, {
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
  const left = options.install ? run(commands, into) : commands;
  if (left.length) {
    console.log(options.install ? '여기서 멈췄어요. 고친 뒤에 이어서 돌려요.' : '이어서 돌려요.');
    for (const command of left) console.log(`  ${command.join(' ')}`);
  }
  console.log('다 되면 `pdd start`로 워크스페이스를 만들고 맵을 열어요.');
  return options.install && left.length ? 1 : 0;
}

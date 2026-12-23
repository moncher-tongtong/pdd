import { spawnSync } from 'node:child_process';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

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
 * 템플릿의 이름 `dot-x`는 `.x`로, `x.tmpl`은 `x`로 적어요. PDD 저장소에서 git, npm, mise가 템플릿을 설정으로
 * 읽지 않게 하려고 그렇게 둬요.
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
      // git은 실행할 수 없는 훅을 건너뛰어서 권한도 옮겨요.
      const { mode } = await stat(source);
      await writeFile(target, fill(await readFile(source, 'utf8')), { flag: 'wx', mode });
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
 * 적은 뒤에 차례로 돌릴 명령이에요. git 저장소가 아니면 `git init`부터 하고, 이 버전의 Claude 플러그인을 프로젝트 설정에
 * 깔아요. 아직 커밋이 없는 저장소면 마지막에 첫 커밋을 해요. PRD로 앱을 만들 때 이 커밋에서 갈라져 나와요.
 */
export function steps(into: string, version: string): string[][] {
  const git = (...args: string[]): boolean => spawnSync('git', args, { cwd: into }).status === 0;
  return [
    ...(git('rev-parse', '--git-dir') ? [] : [['git', 'init', '-b', 'main']]),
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
    ...(git('rev-parse', '--quiet', '--verify', 'HEAD')
      ? []
      : [
          ['git', 'add', '--all'],
          ['git', 'commit', '--quiet', '-m', 'PDD로 앱의 뼈대를 깔았어요'],
        ]),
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

import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { type Declaration, declarations } from './docs-interface.js';

export interface Sdk {
  path: string;
  /** `macOS`, `iOS`처럼 `@available`에 적는 이름이에요. */
  os: string;
  version: string;
  /** `arm64-apple-macos27.2`처럼 적어요. */
  target: string;
  interfaces: Source[];
  headers: Header[];
  /** 헤더에 적힌 이름과 `.apinotes`가 붙인 Swift의 이름이에요. `['NSTimer', 'Timer']`처럼 적어요. */
  renames: [string, string][];
  /** 타입 앞에 붙어 있으면 뗄 모듈의 이름이에요. */
  modules: string[];
}

interface Source {
  module: string;
  text: string;
}

interface Header extends Source {
  /** `module`의 선언을 쓰려면 import할 모듈이에요. */
  imported: string;
}

export interface Found {
  declarations: Declaration[];
  /** 후보가 너무 많아 열지 않은 Objective-C 헤더의 수예요. */
  unopened: number;
}

/** 한 번에 Swift로 옮길 Objective-C 헤더의 수예요. 하나에 0.2초쯤 걸려요. */
const HEADERS = 16;
/** 이름이 흔할 때 먼저 여는 프레임워크예요. */
const FIRST = /^(?:AppKit|UIKit|Foundation)\./;
/** 프레임워크가 아닌데 Swift에서 자주 쓰는 모듈과 그 헤더가 있는 폴더예요. */
const LIBRARIES = { Dispatch: 'usr/include/dispatch', ObjectiveC: 'usr/include/objc', os: 'usr/include/os' };

export function openSdk(path: string): Sdk {
  const settings = JSON.parse(readFileSync(join(path, 'SDKSettings.json'), 'utf8'));
  const target = settings.SupportedTargets[settings.CanonicalName.replace(/[\d.]+$/, '')];
  const system = `apple-${target.LLVMTargetTripleSys}`;
  const environment = target.LLVMTargetTripleEnvironment && `-${target.LLVMTargetTripleEnvironment}`;

  // WebKit처럼 다른 곳을 가리키는 링크인 프레임워크는 glob이 건너뛰어요.
  const inside = (folder: string, extension: string, recursive = false): string[] =>
    existsSync(join(path, folder))
      ? readdirSync(join(path, folder), { encoding: 'utf8', recursive })
          .filter((name) => name.endsWith(extension))
          .map((name) => join(folder, name))
      : [];
  // Kernel처럼 Modules가 없는 것은 Swift에서 import할 수 없어요.
  const frameworks = ['Frameworks', 'SubFrameworks']
    .flatMap((folder) => inside(join('System/Library', folder), '.framework'))
    .filter((framework) => existsSync(join(path, framework, 'Modules')));
  const nested = frameworks.flatMap((framework) => inside(join(framework, 'Frameworks'), '.framework'));
  const interfaces = [...frameworks.map((framework) => join(framework, 'Modules')), 'usr/lib/swift']
    .flatMap((folder) => inside(folder, '.swiftmodule'))
    .flatMap((module) => {
      const file = ['arm64e', 'arm64']
        .map((cpu) => join(path, module, `${cpu}-${system}${environment}.swiftinterface`))
        .find((candidate) => existsSync(candidate));
      return file ? [{ module: basename(module, '.swiftmodule'), text: readFileSync(file, 'utf8') }] : [];
    });
  const included = [
    ...[...frameworks, ...nested].map((framework) => [
      Array.from(framework.matchAll(/(\w+)\.framework/g), ([, name]) => name).join('.'),
      join(framework, 'Headers'),
    ]),
    ...Object.entries(LIBRARIES),
  ];
  const headers = included.flatMap(([library, folder]) =>
    inside(folder, '.h', true).map((header) => {
      const text = readFileSync(join(path, header), 'utf8');
      const group = dirname(relative(folder, header)).replaceAll('/', '.');
      // clang은 헤더마다 하위 모듈을 만들어요. `pwr_mgt`처럼 폴더에 묶은 것은 `IOKit.pwr_mgt`로 따로 import해요.
      return group === '.'
        ? {
            module: `${library}.${basename(header, '.h').replace(/\W/g, '_')}`,
            imported: library.split('.')[0],
            text,
          }
        : { module: `${library}.${group}`, imported: `${library}.${group}`, text };
    }),
  );
  const renames = [...included.map(([, folder]) => folder), 'usr/include']
    .flatMap((folder) => inside(folder, '.apinotes'))
    .flatMap((notes) =>
      Array.from(
        readFileSync(join(path, notes), 'utf8').matchAll(
          /^ *- (?:Name|Selector): *'?(\w+)(?:.*\n(?! *- ))*? *SwiftName: *'?([\w.]+)/gm,
        ),
        ([, written, swift]): [string, string] => [written, swift],
      ),
    );
  return {
    path,
    os: target.PlatformFamilyDisplayName,
    version: settings.Version,
    target: `arm64-${system}${settings.Version}${environment}`,
    interfaces,
    headers,
    renames,
    modules: [...new Set([...interfaces, ...headers].map(({ module }) => module.split('.')[0]))],
  };
}

/** 헤더가 `names` 가운데 하나를 선언할 만한지 가르는 정규식이에요. 타입으로 쓰기만 하는 헤더를 걸러요. */
export function declaring(names: string[], loose: boolean): RegExp {
  const any = loose ? String.raw`\w*` : '';
  const start = String.raw`\b${any}(?:${names.join('|')})`;
  const word = String.raw`${start}${any}\b`;
  // `NSWindowStyleMaskTitled`를 Swift로 옮기면 `titled`예요.
  const members = names
    .filter((name) => /^[a-z]/.test(name))
    .map((name) => name[0].toUpperCase() + name.slice(1));
  const value = members.length ? String.raw`(?:${word}|\w(?:${members.join('|')})\b)` : word;
  return new RegExp(
    [
      String.raw`@(?:interface|protocol)\s+${word}(?!\s*[;,])`,
      // `beginSheetModalForWindow:`를 Swift로 옮기면 `beginSheetModal(for:)`예요.
      String.raw`^\s*[-+]\s*\([^;{]*?\)\s*${start}`,
      String.raw`^\s*@property\b[^;]*?${start}\w*\s*(?:[;,)]|[A-Z_]{3,})`,
      String.raw`_(?:ENUM|OPTIONS)\([^)]*${word}`,
      String.raw`(?:SWIFT_NAME|_SWIFT)\([^)]*${word}`,
      // `NSWindowStyleMaskTitled = 1 << 0,`
      String.raw`^\s*\w*${value}\s*(?:[,=]|[A-Z_]{3,})`,
      // `CGContext`는 `typedef struct CGContext *CGContextRef;`로 선언해요.
      String.raw`^\s*(?:typedef|extern|static|\}|[A-Z_]+_(?:EXTERN|EXPORT))[^;{]*(?:${value}|${start}Ref)\s*(?:[;,()=]|[A-Z_]{3,})`,
      // `OSStatus SecItemAdd(CFDictionaryRef attributes, …)`
      String.raw`^[A-Za-z_][^;{}()#=]*${word}\s*\(`,
      String.raw`^\s*#define\s+${word}`,
    ].join('|'),
    loose ? 'mi' : 'm',
  );
}

/** Objective-C 헤더를 Swift에서 보이는 모양으로 옮겨 읽어요. */
async function synthesized(sdk: Sdk, { module, imported }: Header): Promise<Declaration[]> {
  const [framework] = module.split('.');
  const fixed = ['swift-synthesize-interface', '-print-fully-qualified-types', '-sdk', sdk.path];
  // 헤더마다 하위 모듈을 만들지 않는 프레임워크는 통째로 옮겨요.
  for (const [from, ...names] of [
    [imported, module],
    [framework, framework, '-include-submodules'],
  ]) {
    const { stdout } = await promisify(execFile)(
      'xcrun',
      [...fixed, '-target', sdk.target, '-module-name', ...names],
      { maxBuffer: Infinity },
    ).catch((error: { stdout: string }) => error); // 다 옮기고도 사소한 오류로 실패했다고 끝나곤 해요.
    const found = declarations(stdout, from, sdk.modules, sdk.os);
    if (found.length) return found;
  }
  return [];
}

/**
 * `이름`이나 `타입.이름`인 선언을 찾아요. 없으면 `NSBezelStyle`처럼 헤더에 적힌 이름으로도 찾아요. `loose`면 대소문자를
 * 가리지 않고, 이름이 같은 것이 없으면 그 글자가 든 것을 찾아요.
 */
export async function find(sdk: Sdk, query: string, loose: boolean): Promise<Found> {
  const fold = (text: string): string => (loose ? text.toLowerCase() : text);
  const ends = (full: string, name: string): boolean => `.${fold(full)}`.endsWith(`.${fold(name)}`);
  const words = query.split('.');
  const mentions = words.map((word) => (loose ? new RegExp(word, 'i') : new RegExp(String.raw`\b${word}\b`)));
  // `NSStatusItem.variableLength`는 다른 헤더에 `NSVariableStatusItemLength`로 적혀 있어요.
  const written = sdk.renames.filter(([, swift]) => ends(swift, words[0]) || ends(swift, query));
  const names = [...new Set([words[0], ...written.map(([name]) => name)])];
  // `setAccessibilityLabel(_:)`은 `accessibilityLabel` 프로퍼티로만 적혀 있어요.
  if (loose && /^set[A-Z]/.test(words[0])) names.push(words[0].slice(3));
  // `declaring`은 느려서 이름이 든 헤더에만 대 봐요.
  const mentioned = new RegExp(names.join('|'), 'i');
  const declares = declaring(names, loose);
  // 이름을 딴 헤더를 먼저 열어요. `NSObject`는 카테고리를 붙이려고 적은 헤더가 많아요.
  const order = ({ module }: Header): number =>
    names.some((name) => module.endsWith(`.${name}`)) ? 0 : FIRST.test(module) ? 1 : 2;
  const candidates = sdk.headers.filter(({ text }) => mentioned.test(text) && declares.test(text));
  const headers = [...new Map(candidates.map((header) => [header.module, header])).values()].sort(
    (one, other) => order(one) - order(other),
  );
  const parsed = [
    ...sdk.interfaces
      .filter(({ text }) => mentions.every((word) => word.test(text)))
      .map(({ module, text }) => declarations(text, module, sdk.modules, sdk.os)),
    ...(await Promise.all(headers.slice(0, HEADERS).map((header) => synthesized(sdk, header)))),
  ].flat();

  const named = (name: string): Declaration[] => parsed.filter((it) => ends(`${it.type}.${it.name}`, name));
  const renamed = sdk.renames
    .filter(([name]) => name === words[0])
    .flatMap(([, swift]) => named([swift, ...words.slice(1)].join('.')));
  const type = words.slice(0, -1).join('.');
  const containing = parsed.filter(
    (it) => loose && (!type || ends(it.type, type)) && fold(it.name).includes(fold(words.at(-1)!)),
  );
  const seen = new Set<string>();
  return {
    declarations: ([named(query), renamed].find((found) => found.length) ?? containing).filter((it) => {
      const key = `${it.type}.${it.signature}`;
      return !seen.has(key) && seen.add(key);
    }),
    unopened: Math.max(0, headers.length - HEADERS),
  };
}

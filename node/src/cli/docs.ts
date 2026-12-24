import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { type Declaration, isNewer } from './docs-interface.js';
import { fetchPage, markdown, near, pagePath, unsuffixed } from './docs-page.js';
import { find, openSdk, type Sdk } from './docs-sdk.js';
import { usage } from './usage.js';

/** 부른 사람이 이어서 칠 명령이에요. 만들기의 에이전트는 앱의 mise 태스크로만 부를 수 있어요. */
const COMMAND = process.env.MISE_TASK_NAME === 'docs' ? 'mise run docs' : 'pdd docs';
/** 한 번에 보이는 선언의 수예요. */
const SHOWN = 12;
/** 숨긴 선언이 어디에 있는지 알려 줄 때 적는 타입의 수예요. */
const PLACES = 8;

export async function docs(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    options: { sdk: { type: 'string', default: 'macosx' } },
    allowPositionals: true,
  });
  const [query = '', ...extra] = positionals;
  if (extra.length) return usage('한 번에 하나만 찾아요');
  if (query.includes('/')) {
    try {
      return await showPage(pagePath(query));
    } catch (error) {
      console.error(`Apple 문서를 받지 못했어요 (${(error as Error).message}). 인터넷 연결을 확인해 주세요`);
      console.error(`SDK의 선언은 인터넷 없이도 찾아요: ${COMMAND} <이름>`);
      return 1;
    }
  }

  // `.glass`, `@Observable`, `#Preview`처럼 코드에 적는 모양으로 찾아도 받아요.
  const [, name, labels = ''] = /^[@#.]*([\w.]*\w)(\([\w:]*\)?)?/.exec(query) ?? [];
  if (!name) return usage('찾을 API의 이름이나 문서의 경로를 적어 주세요');
  const xcrun = spawnSync('xcrun', ['--sdk', values.sdk, '--show-sdk-path'], { encoding: 'utf8' });
  if (xcrun.status !== 0) {
    console.error(
      `${values.sdk} SDK를 찾지 못했어요. Xcode가 깔린 맥에서 --sdk macosx나 --sdk iphoneos로 찾아요`,
    );
    return 1;
  }
  const text = await declared(openSdk(xcrun.stdout.trim()), name, labels);
  if (text) {
    console.log(text);
    return 0;
  }
  console.error(`${values.sdk} SDK에서 찾지 못했어요: ${name}. 이름을 줄여서 다시 찾아보세요`);
  const member = name.replace(/^.*\./, '');
  console.error(
    member === name
      ? `타입을 알면 붙여서 찾아보세요: ${COMMAND} 타입.${name}`
      : `물려받은 멤버일 수 있어요. 타입을 떼고 찾아보세요: ${COMMAND} ${member}`,
  );
  return 1;
}

async function showPage(path: string): Promise<number> {
  const page = await fetchPage(path);
  if (page) {
    console.log(markdown(page));
    return 0;
  }
  const others = await near(path);
  if (others.length === 1 && unsuffixed(others[0].path) === path) return showPage(others[0].path);
  console.error(`없는 경로예요: ${path}`);
  if (others.length) {
    // 구분자가 붙은 경로는 인자 이름까지 같아서 시그니처를 봐야 고를 수 있어요.
    const lines = others.map((it) => (unsuffixed(it.path) === it.path ? it.path : `${it.path} ${it.title}`));
    const count = others.length > SHOWN ? ` ${others.length}개 가운데 ${SHOWN}개` : '';
    console.error([`이름이 같은 문서${count}예요`, ...lines.slice(0, SHOWN)].join('\n  '));
  }
  const [type, member] = unsuffixed(path).replace(/\(.*$/, '').split('/').slice(-2);
  console.error(`SDK에서 이름으로 찾으려면: ${COMMAND} ${member === 'init' ? `${type}.init` : member}`);
  return 1;
}

/** `name`의 선언을 적어요. `labels`는 `(_:in:)`처럼 적고, 맞는 것이 있으면 그것만 남겨요. 찾지 못하면 없어요. */
export async function declared(sdk: Sdk, name: string, labels = ''): Promise<string | undefined> {
  const exact = await find(sdk, name, false);
  const { declarations: all, unopened } = exact.declarations.length ? exact : await find(sdk, name, true);
  if (!all.length) return undefined;
  const member = name.replace(/^.*\./, '');
  // `sleep(for:)`처럼 기본값이 있는 뒤쪽 인자를 빼고 적어도 받아요.
  const start = labels.replace(')', '');
  const labeled = all.filter(({ path }) => path.includes(`${member}${start}`.toLowerCase()));
  const declarations = labeled.length ? labeled : all;

  const lines = [`${sdk.os} ${sdk.version} SDK`];
  const loose = all[0].name !== member;
  if (loose) lines.push(`이름이 ${name}인 선언은 없어요. 이름이 비슷한 선언이에요.`);
  else if (!labeled.length)
    lines.push(`인자가 ${start} 꼴로 시작하는 선언은 없어요. 이름이 같은 선언이에요.`);
  const places = new Map<string, Declaration[]>();
  for (const declaration of declarations.toSorted((one, other) => rank(one) - rank(other))) {
    const place = [declaration.module, declaration.type].filter(Boolean).join(' · ');
    places.set(place, [...(places.get(place) ?? []), declaration]);
  }
  let left = SHOWN;
  for (const [place, members] of places) {
    if (left <= 0) break;
    lines.push('', place);
    for (const declaration of members.splice(0, left)) {
      left--;
      lines.push(`  ${declaration.signature}`, `    ${since(declaration, sdk.os)} · ${declaration.path}`);
      lines.push(...(await instead(sdk, declaration)));
    }
  }
  const hidden = [...places].filter(([, members]) => members.length).map(([place]) => place);
  lines.push('');
  if (hidden.length) {
    const named = [...hidden.slice(0, PLACES), ...(hidden.length > PLACES ? ['…'] : [])].join(', ');
    lines.push(`${declarations.length - SHOWN}개를 더 숨겼어요: ${named}`);
  }
  // 맨 바깥의 선언을 찾았으면 나머지 헤더는 그 타입을 넓히거나 이름이 비슷한 것이에요.
  const missed = declarations.some(({ type }) => type === '') ? 0 : unopened;
  if (missed) lines.push(`이 이름이 있을 만한 Objective-C 헤더 ${missed}개는 열지 않았어요.`);
  if (hidden.length || missed) {
    const labeling = `${name === member ? `\`타입.${member}\` 또는 ` : ''}\`'${name}(인자:'\`처럼`;
    const narrower = loose ? '이름을 더 길게' : labeling;
    lines.push(`${narrower} 적으면 좁혀져요.`);
  }
  lines.push(`설명과 예시는 \`${COMMAND} '<경로>'\`로 봐요. 경로는 짐작한 것이에요.`);
  return lines.join('\n');
}

/** 먼저 보일수록 작아요. 바로 쓸 수 있는 것, 찾는 이름에 가까운 것, 자주 쓰는 모듈의 것이 먼저예요. */
function rank({ module, type, name, availability }: Declaration): number {
  const usable = availability.unavailable ? 2 : availability.deprecated === undefined ? 0 : 1;
  const depth = type === '' ? 0 : type === 'View' ? 1 : 2;
  const common = ['SwiftUI', 'AppKit', 'UIKit', 'Foundation', 'SwiftData', 'Swift'].indexOf(module);
  return usable * 1e5 + name.length * 100 + depth * 10 + (common < 0 ? 9 : common);
}

function since({ availability }: Declaration, os: string): string {
  if (availability.unavailable) return `${os}에서는 쓸 수 없어요`;
  const from = availability.introduced ? `${os} ${availability.introduced}부터` : `${os} 모든 버전`;
  if (availability.deprecated === undefined) return from;
  if (/^100000\b/.test(availability.deprecated)) return `${from}, 앞으로 없어질 예정`;
  return `${from}, ${availability.deprecated && `${availability.deprecated}에서 `}deprecated`;
}

/** 대신 쓰라는 API예요. 그 API가 더 새 OS에만 있으면 그 사실도 적어요. */
async function instead(sdk: Sdk, { type, availability }: Declaration): Promise<string[]> {
  if (!availability.instead) return [];
  const message = availability.instead;
  const quoted = Array.from(message.matchAll(/`([^`]+)`/g), ([, code]) => code).join(' ');
  // 문장에서는 `NavigationStack`처럼 중간에 대문자가 있는 낱말만 API의 이름으로 봐요.
  const names = Array.from(
    (quoted || message).matchAll(/(?<![\w.])(\.?)([A-Za-z]\w*(?:\.\w+)*)(?![\w:])/g),
  ).filter(([, , name]) => name !== 'init' && (quoted || !message.includes(' ') || /[a-z][A-Z]/.test(name)));
  const later = new Set<string>();
  for (const [, dot, name] of names) {
    const usable = (await find(sdk, name, false)).declarations.filter(
      (it) => !it.availability.unavailable && it.availability.deprecated === undefined,
    );
    const siblings = usable.filter((it) => it.type === type);
    // `.bordered`처럼 점으로 시작하면 어느 타입의 것인지 몰라서 같은 타입에 있는 것만 믿어요.
    const versions = (siblings.length || dot ? siblings : usable).map(
      (it) => it.availability.introduced ?? '0',
    );
    const [first] = versions.toSorted((one, other) => (isNewer(one, other) ? 1 : -1));
    if (first && isNewer(first, availability.introduced ?? '0')) {
      later.add(`${name}: ${sdk.os} ${first}부터`);
    }
  }
  return [`    대신: ${message}${later.size ? ` (${[...later].join(', ')})` : ''}`];
}

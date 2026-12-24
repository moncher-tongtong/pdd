/** 한 OS에서 언제부터 쓸 수 있고 언제 없어지는지예요. */
export interface Availability {
  /** 없으면 SDK가 지원하는 모든 버전에 있어요. */
  introduced?: string;
  unavailable?: boolean;
  /** 버전을 적지 않은 것은 빈 문자열이고, `100000.0`은 버전을 정하지 않고 앞으로 없앤다는 뜻이에요. */
  deprecated?: string;
  /** 대신 쓸 새 이름이나 안내하는 문장이에요. */
  instead?: string;
}

/** Swift 인터페이스에 적힌 공개 선언이에요. */
export interface Declaration {
  /** import할 모듈이에요. 둘을 함께 import해야 보이면 `PhotosUI + SwiftUI`로 적어요. */
  module: string;
  /** 감싼 타입이에요. `NSPasteboard.PasteboardType`처럼 이어 적고, 맨 바깥이면 비어요. */
  type: string;
  name: string;
  signature: string;
  availability: Availability;
  /** Apple 문서의 경로로 짐작한 것이에요. */
  path: string;
}

interface Scope {
  module: string;
  types: string[];
  /** extension에 붙은 조건이에요. */
  where: string[];
  availability: Availability;
  hidden: boolean;
}

/** 문서와 import에서는 다른 이름으로 부르는 모듈이에요. */
const PUBLIC_NAMES: Record<string, string> = {
  SwiftUICore: 'SwiftUI',
  RealityFoundation: 'RealityKit',
  UIUtilities: 'UIKit',
  ARKitCore: 'ARKit',
  ARKitFoundation: 'ARKit',
  ARKitUI: 'ARKit',
  _LocationEssentials: 'CoreLocation',
  _Concurrency: 'Swift',
  _StringProcessing: 'Swift',
  _Builtin_float: 'Swift',
};

const ATTRIBUTE = /@[\w.:]+/y;
const MODIFIER =
  /(?:public|open|internal|private|fileprivate|package|nonisolated|final|static|class(?= +(?:func|var|let|subscript)\b)|mutating|nonmutating|override|dynamic|convenience|required|indirect|optional|lazy|weak|unowned|prefix|postfix|infix|borrowing|consuming|__consuming|distributed)(?:\(\w+\))?(?= )/y;
const HIDING = ['internal', 'private', 'fileprivate', 'package'];
const NOISE = [
  'public',
  'open',
  'nonisolated',
  'final',
  'override',
  'dynamic',
  'convenience',
  'lazy',
  '__consuming',
];
const DECLARATION =
  /^(extension|func|var|let|init|subscript|struct|class|enum|actor|protocol|typealias|associatedtype|case|macro)\b(?: +((?<=extension )[\w.`]+|`?\w+`?|[^\s\w(]+))?/;
const TYPES = ['struct', 'class', 'enum', 'actor', 'protocol', 'extension'];
const LABELED = ['func', 'init', 'subscript', 'case', 'macro'];

/** `at`에서 연 괄호나 따옴표가 닫히는 자리예요. */
function closing(text: string, at: number): number {
  let depth = 0;
  let quoted = false;
  for (let index = at; index < text.length; index++) {
    const character = text[index];
    if (character === '\\') index++;
    else if (character === '"') quoted = !quoted;
    else if (!quoted && '([{<'.includes(character)) depth++;
    else if (!quoted && (')]}'.includes(character) || (character === '>' && text[index - 1] !== '-')))
      depth--;
    if (depth === 0 && !quoted) return index;
  }
  return text.length;
}

/** `from`부터 괄호와 따옴표 바깥에서 `character`가 처음 나오는 자리예요. 없으면 글의 끝이에요. */
function outside(text: string, character: string, from: number): number {
  let index = from;
  while (index < text.length && text[index] !== character) {
    index = '([{<"'.includes(text[index]) ? closing(text, index) + 1 : index + 1;
  }
  return Math.min(index, text.length);
}

function commaSeparated(text: string): string[] {
  const parts = [];
  for (let start = 0; start < text.length;) {
    const end = outside(text, ',', start);
    parts.push(text.slice(start, end).trim());
    start = end + 1;
  }
  return parts;
}

/** 이 줄까지 열려 있는 중괄호가 몇 개 늘었는지예요. */
function opened(line: string): number {
  const bare = line.replace(/"(?:\\.|[^"\\])*"/g, '');
  return bare.split('{').length - bare.split('}').length;
}

/** 앞에 붙은 특성과 수식어를 떼어 내요. */
function split(line: string): { attributes: string[]; modifiers: string[]; rest: string } {
  const attributes: string[] = [];
  const modifiers: string[] = [];
  let at = 0;
  for (;;) {
    while (line[at] === ' ') at++;
    ATTRIBUTE.lastIndex = MODIFIER.lastIndex = at;
    const attribute = ATTRIBUTE.exec(line);
    const modifier = MODIFIER.exec(line);
    if (attribute) {
      const end = at + attribute[0].length;
      const next = '(<'.includes(line[end] ?? ' ') ? closing(line, end) + 1 : end;
      attributes.push(line.slice(at, next));
      at = next;
    } else if (modifier) {
      modifiers.push(modifier[0]);
      at += modifier[0].length;
    } else return { attributes, modifiers, rest: line.slice(at) };
  }
}

function newer(one: string | undefined, other: string | undefined): string | undefined {
  if (!one || !other) return one ?? other;
  return isNewer(one, other) ? one : other;
}

export function isNewer(version: string, than: string): boolean {
  return version.localeCompare(than, 'en', { numeric: true }) > 0;
}

function availability(attributes: string[], os: string): Availability {
  const found: Availability = {};
  for (const attribute of attributes) {
    if (!attribute.startsWith('@available(')) continue;
    const items = commaSeparated(attribute.slice('@available('.length, -1));
    // `@available(iOS 26.0, macOS 26.0, *)`
    if (/ [\d.]+$/.test(items[0])) {
      const versions = new Map(items.map((item) => item.split(' ') as [string, string]));
      found.introduced = versions.get(os) ?? found.introduced ?? versions.get('anyAppleOS');
      continue;
    }
    // `@available(macOS, introduced: 10.15, deprecated: 100000.0, message: "…")`
    if (![os, 'anyAppleOS', '*', 'swift'].includes(items[0])) continue;
    const given = new Map(
      items.slice(1).map((item) => {
        const [, key, value = ''] = /^(\w+)(?::\s*(.*))?$/.exec(item) ?? [];
        return [key, value.replace(/^"|"$/g, '').replace(/\\n/g, ' ').replace(/\\(.)/g, '$1')];
      }),
    );
    if (items[0] !== 'swift') found.introduced = given.get('introduced') ?? found.introduced;
    if (given.has('unavailable') || given.has('obsoleted')) found.unavailable = true;
    if (given.has('deprecated')) found.deprecated = items[0] === 'swift' ? '' : given.get('deprecated');
    found.instead = given.get('renamed') ?? given.get('message') ?? found.instead;
  }
  return found;
}

function inside(outer: Availability, own: Availability): Availability {
  return {
    introduced: newer(outer.introduced, own.introduced),
    unavailable: outer.unavailable || own.unavailable,
    deprecated: own.deprecated ?? outer.deprecated,
    instead: own.instead ?? outer.instead,
  };
}

function publicName(module: string): string {
  // `_PhotosUI_SwiftUI`는 두 모듈을 함께 import할 때만 보이는 모듈이에요.
  return PUBLIC_NAMES[module] ?? module.replace(/^_([^_]+)_(\w+)$/, '$1 + $2');
}

/** 문서에서 부르는 이름이에요. 함수에는 `glassEffect(_:in:)`처럼 인자 이름이 붙어요. */
function title(kind: string, name: string, after: string): string {
  const open = after.startsWith('<') ? closing(after, 0) + 1 : 0;
  if (!LABELED.includes(kind) || after[open] !== '(') return name;
  const labels = commaSeparated(after.slice(open + 1, closing(after, open))).map((parameter) => {
    const [, outer, inner] = /^(\w+)(?: (\w+))?:/.exec(split(parameter).rest.replaceAll('`', '')) ?? [];
    return `${!outer || (kind === 'subscript' && !inner) ? '_' : outer}:`;
  });
  return `${name}(${labels.join('')})`;
}

/** 본문을 떼고, 값을 바꿀 수 있는 프로퍼티인지만 남겨요. */
function shortened(rest: string, kind: string, from: number): string {
  const start = outside(rest, '{', from);
  const text = rest
    .slice(0, start)
    .replace(/ = #externalMacro\([^)]*\)?/, '')
    .replace(/@_\w+(?:\([^)]*\))? ?|@preconcurrency |__owned |__shared /g, '')
    .trim();
  if (start === rest.length || !['var', 'subscript'].includes(kind)) return text;
  return `${text} ${/^\{[\w ]+\}$/.exec(rest.slice(start))?.[0] ?? '{ get }'}`;
}

/** 주석과 빈 줄을 뺀 줄이에요. 옛 컴파일러가 읽을 같은 선언이 한 번 더 있는 `#else`도 빼요. */
function* codeLines(text: string): Generator<string> {
  const branches: boolean[] = [];
  for (const raw of text.replace(/("(?:\\.|[^"\\\n])*")|\/\/.*|\/\*[\s\S]*?\*\/ ?/g, '$1').split('\n')) {
    const line = raw.trim();
    const directive = /^#(if|else|elseif|endif)\b/.exec(line)?.[1];
    if (directive === 'if') branches.push(true);
    else if (directive === 'endif') branches.pop();
    else if (directive) branches[branches.length - 1] = false;
    else if (line && !branches.includes(false)) yield line;
  }
}

/**
 * `text`는 `.swiftinterface`나 `swift-synthesize-interface`가 만든 것이에요. `modules`에 든 이름이 타입 앞에 붙어 있으면
 * 떼요. `os`는 `macOS`처럼 적어요.
 */
export function declarations(text: string, module: string, modules: string[], os: string): Declaration[] {
  const found: Declaration[] = [];
  const qualifier = new RegExp(String.raw`\b\w+::|(?<![\w.:])(?:${modules.join('|')})\.(?=[\w\`])`, 'g');
  const scopes: Scope[] = [];
  const types = new Map<string, Availability>();
  let attributes: string[] = [];
  /** 함수의 본문처럼 선언을 찾지 않을 중괄호의 깊이예요. */
  let body = 0;
  let property: Declaration | undefined;

  for (const line of codeLines(text)) {
    if (body > 0) {
      if (body === 1 && property && /(?:^| )(?:set|_modify)\b/.test(line)) {
        property.signature = property.signature.replace(/\{ get \}$/, '{ get set }');
      }
      body += opened(line);
      continue;
    }
    if (line.startsWith('}')) {
      scopes.pop();
      continue;
    }
    const own = split(line);
    attributes.push(...own.attributes);
    if (!own.rest) continue;
    const outer = scopes.at(-1) ?? { module, types: [], where: [], availability: {}, hidden: false };
    const current = inside(outer.availability, availability(attributes, os));
    const actor = attributes.some((attribute) => /\bMainActor$/.test(attribute)) ? ['@MainActor'] : [];
    attributes = [];
    property = undefined;

    const rest = own.rest.replace(qualifier, '');
    const [head = '', kind = '', written = kind] = DECLARATION.exec(rest) ?? [];
    const name = written.replaceAll('`', '');
    const hidden = outer.hidden || /^_|\._/.test(name) || own.modifiers.some((it) => HIDING.includes(it));
    if (TYPES.includes(kind) && line.endsWith('{')) {
      const extension = kind === 'extension';
      const conditions = extension ? commaSeparated(/ where (.*) \{$/.exec(rest)?.[1] ?? '') : [];
      const [, first] = /^extension (\w+)/.exec(own.rest) ?? [];
      scopes.push({
        // 다듬으면서 떼어 낸 첫 이름이 넓힌 타입의 모듈이에요.
        module: first && !rest.startsWith(`extension ${first}`) ? first : outer.module,
        types: [...outer.types, ...name.split('.')],
        where: conditions.filter((condition) => !condition.startsWith('Self ==')),
        availability: current,
        hidden,
      });
      if (!extension) types.set([...outer.types, name].join('.'), current);
    } else body = opened(line);
    if (!kind || kind === 'extension' || hidden) continue;

    const after = rest.slice(head.length).replace(/^[?!]/, '').trimStart();
    const signature = [
      ...actor,
      ...own.modifiers.filter((modifier) => !NOISE.includes(modifier.replace(/\(.*/, ''))),
      shortened(rest, kind, head.length),
      ...(outer.where.length ? [rest.includes(' where ') ? ',' : 'where', outer.where.join(', ')] : []),
    ];
    property = {
      module: publicName(module),
      type: outer.types.join('.'),
      name,
      signature: signature.join(' ').replace(' ,', ','),
      availability: current,
      path: [publicName(outer.module).split(/[ .]/)[0], ...outer.types, title(kind, name, after)]
        .join('/')
        .toLowerCase(),
    };
    found.push(property);
  }

  // extension에는 넓힌 타입의 버전이 적혀 있지 않기도 해요.
  for (const declaration of found) {
    const parts = declaration.type.split('.');
    for (const index of parts.keys()) {
      const owner = types.get(parts.slice(0, index + 1).join('.'));
      if (owner) declaration.availability = inside(owner, declaration.availability);
    }
  }
  return found;
}

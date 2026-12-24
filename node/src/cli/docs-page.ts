const DATA = 'https://developer.apple.com/tutorials/data';
/** 본문과 관련 항목을 각각 이만큼까지만 적어요. */
const LIMIT = 6000;

/** 문단 안의 조각이에요. 글, 코드, 다른 문서의 이름, 강조한 글이 모두 이 모양이에요. */
interface Inline {
  text?: string;
  code?: string;
  identifier?: string;
  inlineContent?: Inline[];
}

export type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'codeListing'; syntax?: string; code: string[] }
  | { type: 'unorderedList' | 'orderedList'; items: { content: Block[] }[] }
  | { type: 'termList'; items: { term: Inline; definition: { content: Block[] } }[] }
  | { type: 'table'; rows: Block[][][] }
  | { type: 'links'; items: string[] }
  | { type: 'row'; columns: { content: Block[] }[] }
  | { type: 'tabNavigator'; tabs: { title: string; content: Block[] }[] }
  | { type: 'aside'; content: Block[] }
  | { type: 'paragraph'; inlineContent: Inline[] };

interface Tokens {
  tokens: { text: string }[];
}

/** 이름과 인자가 같아 한 쪽에 함께 적힌 선언이에요. OS 버전은 자기 쪽에만 있어요. */
interface Overload extends Tokens {
  identifier: string;
}

interface Section {
  title: string;
  identifiers: string[];
}

/** Apple 문서의 한 쪽에서 읽는 부분이에요. */
export interface Page {
  identifier: { url: string };
  metadata: {
    title: string;
    roleHeading?: string;
    modules?: { name: string }[];
    platforms?: { name: string; introducedAt?: string; deprecatedAt?: string }[];
  };
  abstract?: Inline[];
  deprecationSummary?: Block[];
  primaryContentSections?: (
    | {
        kind: 'declarations';
        declarations: (Tokens & { otherDeclarations?: { declarations: Overload[] } })[];
      }
    | { kind: 'parameters'; parameters: { name: string; content: Block[] }[] }
    | { kind: 'content'; content: Block[] }
    | { kind: 'mentions' }
  )[];
  topicSections?: Section[];
  relationshipsSections?: Section[];
  seeAlsoSections?: Section[];
  references: Record<string, { title?: string; kind?: string }>;
}

interface Entry {
  path?: string;
  title: string;
  children?: Entry[];
}

/** 웹 주소를 붙여 넣어도 `swiftui/view/glasseffect(_:in:)`만 남겨요. */
export function pagePath(written: string): string {
  return written
    .replace(/^(?:https:\/\/developer\.apple\.com)?\/?documentation\//, '')
    .replace(/[?#].*$/, '')
    .replace(/^\/|\/$/g, '')
    .toLowerCase();
}

/** 없는 주소면 없어요. */
async function receive(path: string): Promise<unknown> {
  const response = await fetch(`${DATA}/${path.split('/').map(encodeURIComponent).join('/')}`);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`developer.apple.com이 ${response.status} 상태로 답했어요`);
  return response.json();
}

export async function fetchPage(path: string): Promise<Page | undefined> {
  return (await receive(`documentation/${path}.json`)) as Page | undefined;
}

/**
 * 경로에서 구분자를 떼요. 문서는 `styleMask`와 `StyleMask`처럼 대소문자만 다른 이름에 `stylemask-swift.struct`처럼, 인자
 * 이름까지 같은 함수에 `accessbehavior-9k4t4`처럼 구분자를 붙여요.
 */
export function unsuffixed(path: string): string {
  return path.replace(/-(?:swift\.[\w.]+|\w{4,5})(?=\/|$)/g, '');
}

/** 없는 경로에 가까운 문서예요. 구분자만 빠진 것, 같은 타입에 있는 것, 이름이 같은 것 순서로 찾아요. */
export async function near(path: string): Promise<{ path: string; title: string }[]> {
  const index = (await receive(`index/${path.split('/')[0]}`)) as
    { interfaceLanguages: { swift?: Entry[] } } | undefined;
  const flat = (entries: Entry[] = []): [string, string][] =>
    entries.flatMap(({ path: known, title, children }) => [
      ...(known ? [[known.replace('/documentation/', ''), title] as [string, string]] : []),
      ...flat(children),
    ]);
  const known = Array.from(new Map(flat(index?.interfaceLanguages.swift)), ([it, title]) => ({
    path: it,
    title,
  }));
  const same = known.filter((it) => unsuffixed(it.path) === path);
  if (same.length) return same;
  const parent = unsuffixed(path).replace(/[^/]*$/, '');
  const name = unsuffixed(path).slice(parent.length).replace(/\(.*$/, '');
  const named = known.filter((it) => unsuffixed(it.path).replace(/^.*\/|\(.*$/g, '') === name);
  const siblings = named.filter((it) => unsuffixed(it.path).startsWith(parent));
  // `init`은 타입마다 있어서 다른 타입의 것은 도움이 되지 않아요.
  return siblings.length || name === 'init' ? siblings : named;
}

/** `doc://com.apple.SwiftUI/documentation/SwiftUI/Glass`에서 이름과 경로를 겸하는 `SwiftUI/Glass`만 남겨요. */
function shortened(identifier: string): string {
  return identifier.replace(/^doc:\/\/[^/]+\/(?:documentation\/)?/, '');
}

/** 한도를 넘기 전까지만 남기고, 잘랐으면 얼마나 잘랐는지 적어요. */
function cut(parts: string[], separator: string, address: string): string {
  let size = 0;
  const kept = parts.filter((part, index) => (size += part.length) <= LIMIT || index === 0);
  const text = kept.join(separator);
  const left = parts.join(separator).length - text.length;
  return left > 0 ? `${text}\n\n(길어서 뒤의 ${left}자를 잘랐어요. 전체는 ${address} 에 있어요)` : text;
}

/** 문서의 조각을 Markdown으로 적어요. `references`는 다른 문서를 가리키는 조각의 이름이에요. */
function writer(references: Page['references']): {
  inline: (content?: Inline[]) => string;
  blocks: (content: Block[], separator: string) => string;
  /** 목록의 항목에 넣을 글이에요. */
  nested: (content: Block[]) => string;
} {
  const inline = (content: Inline[] = []): string =>
    content
      .map(({ text, code, identifier = '', inlineContent }) => {
        const { title, kind } = references[identifier] ?? {};
        if (code) return `\`${code}\``;
        return text ?? (title && kind === 'symbol' ? `\`${title}\`` : title) ?? inline(inlineContent);
      })
      .join('')
      .replace(/\s+/g, ' ');

  const block = (it: Block): string => {
    switch (it.type) {
      case 'heading':
        return `${'#'.repeat(it.level)} ${it.text}`;
      case 'codeListing':
        return ['```' + (it.syntax ?? ''), ...it.code, '```'].join('\n');
      case 'unorderedList':
        return it.items.map(({ content }) => `- ${nested(content)}`).join('\n');
      case 'orderedList':
        return it.items.map(({ content }, index) => `${index + 1}. ${nested(content)}`).join('\n');
      case 'termList':
        return it.items
          .map(({ term, definition }) => `- ${inline([term])}: ${nested(definition.content)}`)
          .join('\n');
      case 'table':
        return it.rows.map((row) => `| ${row.map((cell) => blocks(cell, ' ')).join(' | ')} |`).join('\n');
      case 'links':
        return it.items.map((identifier) => `- ${shortened(identifier)}`).join('\n');
      case 'row':
        return it.columns
          .map(({ content }) => blocks(content, '\n'))
          .filter(Boolean)
          .join('\n');
      case 'tabNavigator':
        return it.tabs
          .map(({ title, content }) => ({ title, text: blocks(content, '\n') }))
          .filter(({ text }) => text)
          .map(({ title, text }) => `${title}:\n${text}`)
          .join('\n');
      case 'aside':
        return `> ${blocks(it.content, ' ')}`;
      case 'paragraph':
        return inline(it.inlineContent).trim();
      default:
        // 그림과 영상처럼 글이 없는 것이에요.
        return '';
    }
  };
  const blocks = (content: Block[], separator: string): string =>
    content.map(block).filter(Boolean).join(separator);
  const nested = (content: Block[]): string => blocks(content, '\n').replaceAll('\n', '\n  ');
  return { inline, blocks, nested };
}

/** 문서를 AI가 읽을 짧은 Markdown으로 적어요. */
export function markdown(page: Page): string {
  const { inline, blocks, nested } = writer(page.references);
  const { title, roleHeading, modules = [], platforms = [] } = page.metadata;
  const own = shortened(page.identifier.url);
  // `.md`를 붙이지 않은 주소는 브라우저에서만 글이 나와요.
  const address = `https://developer.apple.com/documentation/${own.toLowerCase()}.md`;
  const versions = platforms.map(({ name, introducedAt = '', deprecatedAt }) =>
    `${name} ${introducedAt}${deprecatedAt ? `(${deprecatedAt}에서 deprecated)` : ''}`.trim(),
  );
  const about = [roleHeading, ...modules.map(({ name }) => name), versions.join(', ')];

  const signatures = new Set<string>();
  const overloads: string[] = [];
  const body: string[] = [];
  for (const section of page.primaryContentSections ?? []) {
    if (section.kind === 'declarations') {
      for (const { tokens, otherDeclarations } of section.declarations) {
        const others = otherDeclarations?.declarations ?? [];
        for (const declaration of [{ tokens }, ...others]) {
          const written = declaration.tokens.map(({ text }) => text).join('');
          signatures.add(written.trim());
        }
        overloads.push(...others.map(({ identifier }) => shortened(identifier)));
      }
    } else if (section.kind === 'parameters') {
      const lines = section.parameters.map(({ name, content }) => `- \`${name}\`: ${nested(content)}`);
      body.push(lines.join('\n'));
    } else if (section.kind === 'content') {
      body.push(...section.content.map((it) => blocks([it], '')).filter(Boolean));
    }
  }

  const related = [page.topicSections, page.relationshipsSections, page.seeAlsoSections]
    .flatMap((sections) => sections ?? [])
    .flatMap((section) => [
      section.title,
      ...section.identifiers.map((identifier) => `- ${shortened(identifier).replace(`${own}/`, '/')}`),
    ]);

  return [
    `# ${title}`,
    about.filter(Boolean).join(' · '),
    page.deprecationSummary && `Deprecated: ${blocks(page.deprecationSummary, ' ')}`,
    signatures.size && ['```swift', ...signatures, '```'].join('\n'),
    overloads.length &&
      `OS 버전은 첫 선언의 것이에요. 나머지의 버전은 여기에 있어요: ${overloads.join(', ')}`,
    inline(page.abstract).trim(),
    cut(body, '\n\n', address),
    related.length && '## 관련 항목',
    related.some((line) => line.startsWith('- /')) && `\`/\`로 시작하는 경로는 앞에 \`${own}\`를 붙여요.`,
    cut(related, '\n', address),
  ]
    .filter(Boolean)
    .join('\n\n');
}

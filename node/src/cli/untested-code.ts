/** `llvm-cov export`가 적은 함수나 클로저 하나예요. */
export interface LlvmFunction {
  name: string;
  filenames: string[];
  /** `llvm-cov export`가 적는 순서예요. 칸은 바이트로 세고, `kind`가 0이 아니면 `#if`로 빠진 코드예요. */
  regions: [
    line: number,
    column: number,
    endLine: number,
    endColumn: number,
    count: number,
    file: number,
    expandedFile: number,
    kind: number,
  ][];
}

interface Region {
  start: number;
  end: number;
  count: number;
  /** 이 안에서 바로 앞에 끝난 갈래예요. */
  last?: Region;
  /** 앞의 갈래로 가지 않아 `else`에 남은 횟수예요. */
  rest: number;
  /** 테스트로 돌릴 수 없어요. `#available`로 갈려 다른 OS에서만 돌거나, 꺼진 등급의 로그에 든 값이에요. */
  isUnreachable?: boolean;
}

/**
 * `a ?? b`의 `b`처럼 컴파일러가 만든 클로저예요. 앞의 값이 있어서 안 돈 것뿐이라 빼요. `Button("담기", action: keep)`의
 * `keep`도 컴파일러가 클로저로 만들지만 이름에 `XE`가 없어요. 안 돌았으면 아무도 누르지 않은 단추라서 남겨요.
 */
const AUTOCLOSURE = /XEfu\d*_$/;
/** 프로퍼티의 처음 값이에요. 컴파일러가 같은 코드로 함수를 여럿 만들거나 `init`에 바로 적어 넣어서, 쓰여도 안 돈 것으로 나와요. */
const INITIAL_VALUE = /vpf[iPF]$/;
/** 아무 일도 하지 않거나 오면 안 되는 블록이에요. */
const NOTHING_TO_TEST =
  /^(\{|(@unknown )?(case|default)\b[^:]*:)\s*((return|break|continue|Spacer\(\)|EmptyView\(\))?\s*\}?$|(fatalError|(precondition|assertion)Failure)\()/;
/** `.keyboardShortcut(.return)`과 `try?`는 블록을 떠나지 않아요. */
const LEAVES = /(?<!\.)\b(return|throw|try(?![?!])|break|continue)\b/;
const BRANCH = /^(\{|case\b|default\b|@unknown\b)/;
const BEFORE_CONDITION = /\b(if|while|switch)$/;
const BY_OS = /#(un)?available\(/;
const IN_CODE = /\/\/.*|\/\*[\s\S]*?\*\/|"""|[\s\S]/y;
const IN_TEXT = /"""|\\?[\s\S]/y;

/**
 * 한 번도 돌지 않은 자리마다 `17 if let problem ⟪{ …⟫`처럼 줄 번호와 그 줄을 적고 돌지 않은 곳을 감싸요. 다른 자리 안에 든
 * 것은 빼요.
 */
export function unrun(functions: LlvmFunction[], file: Buffer): string[] {
  // 칸을 바이트로 세서, 글자 하나가 한 바이트가 되게 읽어요.
  const source = file.toString('latin1');
  const starts = [0, ...Array.from(source.matchAll(/\n/g), ({ index }) => index + 1)];
  const code = withoutText(source);
  const names = new Set(functions.map(({ name }) => name));
  // `isolated deinit`은 같은 코드로 `fd`와 `fD`를 만들고 `fd`만 불러요.
  const isCopy = (name: string): boolean => name.endsWith('fD') && names.has(name.replace(/D$/, 'd'));
  const located = functions.map(({ name, regions }) => ({
    name,
    regions: regions
      .filter(([, , , , , , , kind]) => kind === 0)
      .map(([line, column, endLine, endColumn, count]): Region => ({
        start: starts[line - 1] + column - 1,
        end: starts[endLine - 1] + endColumn - 1,
        count,
        rest: count,
      })),
  }));
  const bodies = located.map(({ regions: [body] }) => body);
  for (const { name, regions } of located) regions[0].isUnreachable = isLogged(name, regions[0], code);
  const never = located
    .filter(({ name }) => !AUTOCLOSURE.test(name) && !INITIAL_VALUE.test(name) && !isCopy(name))
    .flatMap(({ regions }) => corrected(regions, without(bodies, regions[0], code)))
    .filter(({ count }) => count === 0)
    .toSorted((one, other) => one.start - other.start || other.end - one.end);

  const text = (from: number, to: number): string => file.toString('utf8', from, to);
  const places = new Set<string>();
  let end = 0;
  for (const region of never) {
    const block = code.slice(region.start, region.end);
    if (region.start < end || NOTHING_TO_TEST.test(block) || /^[\s(){}[\],;]*$/.test(block)) continue;
    end = region.end;
    if (region.isUnreachable) continue;
    const from = region.start + block.search(/\S/);
    const line = starts.findLastIndex((start) => start <= from);
    const lineEnd = (starts[line + 1] ?? source.length + 1) - 1;
    const inside = region.end > lineEnd ? `${text(from, lineEnd)} …` : text(from, region.end);
    places.add(`${line + 1} ${text(starts[line], from).trimStart()}⟪${inside}⟫${text(region.end, lineEnd)}`);
  }
  return [...places];
}

/** 로그에 넣은 값이에요. `Logger`는 `\(…)`에 든 것을 클로저로 받아 두고, 켜진 등급일 때만 불러요. */
function isLogged(name: string, { start }: Region, code: string): boolean {
  return /fu\d*_$/.test(name) && code.slice(0, start).trimEnd().endsWith('\\(');
}

/** 주석과 문자열에 든 글을 같은 길이의 빈칸으로 지운 코드예요. `\(…)`에 든 것은 코드라서 남겨요. */
function withoutText(source: string): string {
  const open: string[] = [];
  let code = '';
  while (code.length < source.length) {
    const quote = open.at(-1)?.startsWith('"') && open.at(-1);
    const pattern = quote ? IN_TEXT : IN_CODE;
    pattern.lastIndex = code.length;
    const token = pattern.exec(source)![0];
    const closes = quote ? token === quote || (token === '\n' && quote === '"') : token === ')';
    const opens = !closes && (quote ? token === '\\(' : /^["(]/.test(token));
    if (closes) open.pop();
    if (opens) open.push(token);
    const isText = quote ? !closes && !opens : /^\/[/*]/.test(token);
    code += isText ? token.replace(/[^\n]/g, ' ') : token;
  }
  return code;
}

/** `body` 안에 든 클로저를 빈칸으로 지운 코드예요. 클로저의 `return`은 바깥 함수를 떠나지 않아요. */
function without(bodies: Region[], body: Region, code: string): string {
  return bodies
    .filter(({ start, end }) => start > body.start && end <= body.end)
    .reduce((left, { start, end }) => left.slice(0, start) + ' '.repeat(end - start) + left.slice(end), code);
}

/**
 * 뷰 빌더에서 Swift가 잘못 적은 횟수를 바로잡고 조건의 영역은 빼요. Swift 6.4는 `else` 없는 `if` 다음의 횟수를 바깥
 * 블록이 아니라 그 `if` 안의 횟수로 셈해요. 그래서 꺼진 `if`의 아래가 모두 돌지 않은 것으로 나오고, 그 아래의 `else`는
 * 돌지 않았는데 돈 것으로도 나와요. 블록을 떠나는 코드가 있는 함수는 뷰 빌더가 아니라서 그대로 둬요.
 */
function corrected(regions: Region[], code: string): Region[] {
  const correct = LEAVES.test(code.slice(regions[0].start, regions[0].end));
  const open: Region[] = [];
  return regions.filter((region) => {
    while (open.length && open.at(-1)!.end <= region.start) open.pop();
    const outer = open.at(-1);
    if (outer) {
      const before = code.slice(outer.last?.end ?? outer.start, region.start).trim();
      if (BEFORE_CONDITION.test(before)) return false;
      region.isUnreachable = BY_OS.test(before) || (outer.last?.isUnreachable && /^(else\b|$)/.test(before));
      if (BRANCH.test(code.slice(region.start, region.end)) || /[?:]$/.test(before)) {
        if (!/^(else\b|:)/.test(before)) outer.rest = outer.count;
        if (!correct && (before === 'else' || before === ':')) region.count = outer.rest;
        outer.rest -= region.count;
        outer.last = region;
      } else if (!correct) region.count = outer.count;
    }
    region.rest = region.count;
    open.push(region);
    return true;
  });
}

import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { usage } from './usage.js';

/** Mac이 앱의 꺼진 자리를 적어 두는 기록이에요. */
interface Report {
  procPath: string;
  exception: { type: string; signal: string; subtype?: string };
  usedImages: { name?: string }[];
  threads: { triggered?: boolean; frames: Frame[] }[];
  lastExceptionBacktrace?: Frame[];
}

interface Frame {
  imageIndex: number;
  symbol?: string;
  sourceFile?: string;
  sourceLine?: number;
}

interface Line {
  threadID: number;
  eventMessage: string;
}

const FRAMES = 12;

/**
 * Mac이 앱의 꺼진 까닭을 살피면서 로그에 남기는 말이에요. 앱 하나를 한 스레드가 차례로 살펴요. macOS 27에서는
 * `ReportCrashService`가 남기고 앱의 이름을 가려서, 이름은 앱의 폴더로 가려요.
 */
const STARTED = 'Parsing corpse';
const REASON = /^ASI found \[(.+?)\] \(.*?\) '(.*)'$/s;
const PATH = /^loadStoreInfo .* from (file:.*)$/;
const DONE = /^client log create type \S+ result (?:success: (.*)|FAILED.*)$/;
/** 까닭이 아니라 앱을 띄운 환경을 적는 곳이에요. */
const RUNTIMES = ['dyld', 'dyld_sim', 'libsystem_sim_platform.dylib', 'CoreSymbolicationDT'];

const NO_REASON = '까닭을 남기지 않았어요. 정수가 넘치거나 잘못된 메모리를 읽으면 그래요.';
const NO_PLACES = '  꺼진 자리는 남아 있지 않아요. Mac은 앱마다 하루에 25개까지만 적어 둬요.';

interface Crash {
  reason: string;
  /** 꺼진 종류와 코드의 자리예요. */
  places: string[];
}

/** 앱의 이름과 그 앱이 든 폴더예요. 이름만으로는 다른 폴더에서 함께 돌던 같은 앱과 가릴 수 없어요. */
interface App {
  name: string;
  folder: string;
}

/** `since`부터 앱이 꺼진 까닭과 자리예요. 앱이 꺼지고 몇 초 뒤에 나와요. */
export async function crashes({ name, folder }: App, since: Date): Promise<Crash[]> {
  const start = `@${Math.floor(since.getTime() / 1_000)}`;
  const place = `${resolve(folder).normalize()}/`;
  const { stdout } = await promisify(execFile)(
    'log',
    ['show', '--style', 'ndjson', '--start', start, '--predicate', 'process BEGINSWITH "ReportCrash"'],
    { maxBuffer: Infinity },
  );
  const found: Crash[] = [];
  const looking = new Map<number, { path: string; words: string[] }>();
  for (const line of stdout.split('\n')) {
    if (!line.includes('"eventMessage"')) continue;
    const { threadID, eventMessage } = JSON.parse(line) as Line;
    if (eventMessage.startsWith(STARTED)) looking.set(threadID, { path: '', words: [] });
    const now = looking.get(threadID);
    if (!now) continue;
    const [, library, reason] = REASON.exec(eventMessage) ?? [];
    if (reason && !RUNTIMES.includes(library)) now.words.push(reason.trim());
    const url = PATH.exec(eventMessage)?.[1];
    // Mac은 한글로 된 폴더의 이름을 자모로 풀어 적어요.
    if (url) now.path = fileURLToPath(url).normalize();
    const isOurs = now.path.startsWith(place) && basename(now.path) === `${name}.app`;
    const done = DONE.exec(eventMessage);
    if (done && isOurs) found.push(crashOf(now.words, done[1]));
  }
  return found;
}

/** 기록은 없을 수도 있어요. Mac은 처음 보는 고장을 적으려고 먼저 적은 것을 지우기도 해요. */
function crashOf(words: string[], path?: string): Crash {
  const reason = words.join('\n') || NO_REASON;
  if (!path || !existsSync(path)) return { reason, places: [] };
  const text = readFileSync(path, 'utf8');
  // 첫 줄에는 앱의 이름과 버전만 있어요.
  const report = JSON.parse(text.slice(text.indexOf('\n'))) as Report;
  const { type, signal, subtype = '' } = report.exception;
  return { reason, places: [`  ${type} ${signal} ${subtype}`.trimEnd(), ...frames(report)] };
}

function frames({ procPath, usedImages, threads, lastExceptionBacktrace }: Report): string[] {
  const app = procPath.slice(procPath.lastIndexOf('/') + 1);
  const { frames } = threads.find(({ triggered }) => triggered)!;
  const named = (lastExceptionBacktrace ?? frames).filter(({ symbol }) => symbol);
  // 매크로가 만든 코드의 파일은 `@__swiftmacro_…`이고, 컴파일러가 만든 코드에는 줄이 없어요.
  const own = named.filter(({ sourceFile, sourceLine }) => sourceLine && !sourceFile?.startsWith('@'));
  return (own.length ? own : named).slice(0, FRAMES).map(({ imageIndex, symbol, sourceFile, sourceLine }) => {
    const { name } = usedImages[imageIndex];
    return `  ${name?.replace(`${app}.debug.dylib`, app)} ${symbol}${sourceLine ? ` ${sourceFile}:${sourceLine}` : ''}`;
  });
}

export function described({ reason, places }: Crash): string {
  return [reason, ...(places.length ? places : [NO_PLACES])].join('\n');
}

export async function crash(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { in: { type: 'string' }, since: { type: 'string' } },
  });
  const [name] = positionals;
  if (!name || !values.in || !values.since) return usage();

  const found = await crashes({ name, folder: values.in }, new Date(Number(values.since) * 1_000));
  const isPlaced = (reason: string): boolean =>
    found.some((other) => other.reason === reason && other.places.length > 0);
  const whole = found.filter(
    ({ reason, places }) => places.length || reason === NO_REASON || !isPlaced(reason),
  );
  for (const text of new Set(whole.map(described))) console.error(`앱이 꺼졌어요. ${text}`);
  return 0;
}

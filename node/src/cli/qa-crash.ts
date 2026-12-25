import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

interface Report {
  procPath: string;
  usedImages: { name?: string; path?: string }[];
  threads: { triggered?: boolean; frames: Frame[] }[];
  lastExceptionBacktrace?: Frame[];
}

interface Frame {
  imageIndex: number;
  symbol?: string;
  sourceFile?: string;
  sourceLine?: number;
}

const WAIT_SECONDS = 15;
const FRAMES = 12;

/** 앱이 꺼진 까닭과 자리예요. 까닭은 시뮬레이터의 로그에, 자리는 Mac이 남긴 기록에 있어요. */
export async function crash(simulator: string, app: string, bundle: string, since: number): Promise<string> {
  const [words, places] = await Promise.all([lastWords(simulator, app), report(simulator, bundle, since)]);
  return [...words, ...places].join('\n');
}

async function lastWords(simulator: string, app: string): Promise<string[]> {
  const said = `processImagePath CONTAINS "/${app}/" AND (eventMessage CONTAINS "Fatal error: " OR eventMessage BEGINSWITH "*** Terminating app")`;
  const show = ['simctl', 'spawn', simulator, 'log', 'show', '--last', '1m', '--style', 'ndjson'];
  const { stdout } = await promisify(execFile)('xcrun', [...show, '--predicate', said]);
  return stdout
    .split('\n')
    .filter((line) => line.includes('"eventMessage"'))
    .slice(-1)
    .map((line) => (JSON.parse(line) as { eventMessage: string }).eventMessage);
}

/** 기록은 앱이 꺼지고 몇 초 뒤에 생겨요. */
async function report(simulator: string, bundle: string, since: number): Promise<string[]> {
  const folder = join(homedir(), 'Library/Logs/DiagnosticReports');
  for (let waited = 0; waited < WAIT_SECONDS; waited++) {
    const fresh = readdirSync(folder)
      .filter((name) => name.endsWith('.ips'))
      .map((name) => join(folder, name))
      .filter((path) => statSync(path).mtimeMs > since)
      .map((path) => readFileSync(path, 'utf8'))
      .find((text) => {
        const head = text.slice(0, text.indexOf('\n'));
        return JSON.parse(head).bundleID === bundle && text.includes(simulator);
      });
    if (fresh) return read(JSON.parse(fresh.slice(fresh.indexOf('\n'))) as Report);
    await sleep(1_000);
  }
  return ['Mac이 남긴 기록이 없어요.'];
}

function read({ lastExceptionBacktrace, threads, usedImages, procPath }: Report): string[] {
  const app = procPath.slice(procPath.lastIndexOf('/') + 1);
  const frames = lastExceptionBacktrace ?? threads.find(({ triggered }) => triggered)?.frames ?? [];
  const own = frames.filter(({ sourceFile }) => sourceFile);
  return (own.length ? own : frames)
    .slice(0, FRAMES)
    .map(({ imageIndex, symbol, sourceFile, sourceLine }) => {
      const { name } = usedImages[imageIndex];
      return `  ${name?.replace(`${app}.debug.dylib`, app)} ${symbol}${sourceLine ? ` ${sourceFile}:${sourceLine}` : ''}`;
    });
}

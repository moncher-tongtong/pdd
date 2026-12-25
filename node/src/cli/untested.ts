import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { relative } from 'node:path';
import { parseArgs } from 'node:util';
import { type LlvmFunction, unrun } from './untested-code.js';
import { usage } from './usage.js';

/** 테스트는 앱을 켜는 코드를 돌릴 수 없어요. 앱이 켜질 때 조립하는 일만 하는 파일이에요. 시나리오는 앱을 켜서 이 코드도 돌려요. */
const ENTRY = /^@main\b/m;

/**
 * OS나 밖의 SDK에 넘기기만 하는 코드가 있는 폴더예요. 테스트에서 돌리면 허락을 묻는 창이 뜨거나 앱이 꺼져요. 시나리오가 돌려도
 * 기기의 고장처럼 일부러 일으킬 수 없는 갈래가 있어서, 파일마다 한 번은 돌았는지만 봐요.
 */
const ADAPTERS = '/Adapters/';

export async function untested(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { qa: { type: 'boolean' } },
  });
  const [derivedData, ...folders] = positionals;
  if (!folders.length) return usage();
  const sources = globSync(folders.map((folder) => `${folder}/**/*.swift`))
    .filter((path) => values.qa || !path.includes(ADAPTERS))
    .map(resolved)
    .toSorted();
  const files = new Map(sources.map((path): [string, LlvmFunction[]] => [path, []]));
  try {
    for (const found of measured(derivedData, Math.max(...sources.map(modified)))) {
      files.get(resolved(found.filenames[0]))?.push(found);
    }
    if (![...files.values()].flat().length) {
      throw new Error(`${folders.join(' ')}에서 테스트가 잰 코드를 찾지 못했어요`);
    }
  } catch (error) {
    console.error(`커버리지를 읽지 못했어요. 테스트를 모두 다시 돌려요 (${(error as Error).message.trim()})`);
    return 1;
  }

  const places = [...files].flatMap(([path, functions]) => {
    const source = readFileSync(path);
    const name = relative(resolved('.'), path);
    if (path.includes(ADAPTERS)) {
      const isUnused = functions.length > 0 && functions.every(({ regions: [[, , , , count]] }) => !count);
      return isUnused ? [`${name}: ⟪파일 전체⟫`] : [];
    }
    if (!values.qa && ENTRY.test(source.toString())) return [];
    return unrun(functions, source).map((place) => `${name}:${place}`);
  });
  if (!places.length) {
    console.log('테스트가 모든 코드를 한 번은 돌렸어요');
    return 0;
  }
  console.error(
    `${values.qa ? '테스트도 시나리오도' : '테스트가'} 한 번도 돌리지 않은 코드 ${places.length}곳이에요. ⟪ ⟫ 안이 돌지 않았어요. 돌려 보는 ${values.qa ? '테스트나 시나리오를' : '테스트를'} 쓰고, 일어날 수 없는 일이면 그 코드를 지워요. OS나 밖의 SDK에 넘기기만 하는 코드면 \`Sources/Adapters\`로 옮겨요.`,
  );
  for (const place of places) console.error(`  ${place}`);
  return 1;
}

/**
 * 마지막 테스트가 잰 함수와 클로저예요. 테스트 번들이 여럿이어도 Xcode가 한 파일로 합쳐 둬요. 테스트한 다음 고친
 * 함수는 다시 빌드하면 여기서 말없이 빠져서, 코드를 고친 적이 있으면 멈춰요.
 */
function measured(derivedData: string, edited: number): LlvmFunction[] {
  const newest = (pattern: string): string =>
    globSync(`${derivedData}/${pattern}`).toSorted((one, other) => modified(other) - modified(one))[0] ?? '';
  const targets: { buildProductPath: string }[] = JSON.parse(
    xcrun('xccov', 'view', '--report', '--only-targets', '--json', newest('Logs/Test/*.xcresult')),
  );
  const objects = targets.flatMap(({ buildProductPath: path }) => {
    // 디버그 빌드의 앱은 코드를 실행 파일이 아니라 그 옆의 dylib에 두고, 정적으로 묶인 패키지는 파일이 없어요.
    const object = [`${path}.debug.dylib`, path].find((candidate) => existsSync(candidate));
    return object ? ['-object', object] : [];
  });
  const profile = newest('Build/ProfileData/*/Coverage.profdata');
  if (modified(profile) < edited) throw new Error('마지막 테스트 다음에 고친 코드가 있어요');
  return JSON.parse(xcrun('llvm-cov', 'export', '-instr-profile', profile, ...objects)).data[0].functions;
}

/** Xcode는 한글이 든 경로를 디스크와 다르게 자모를 풀어 적기도 해서, 하나로 맞춰요. */
function resolved(path: string): string {
  return realpathSync(path).normalize();
}

function modified(path: string): number {
  return statSync(path).mtimeMs;
}

function xcrun(...command: string[]): string {
  const { status, stdout, stderr } = spawnSync('xcrun', command, { encoding: 'utf8', maxBuffer: 2 ** 30 });
  if (status !== 0) throw new Error(stderr);
  return stdout;
}

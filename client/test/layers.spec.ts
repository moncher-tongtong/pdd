import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const SRC = join(import.meta.dirname, '../src');

/** 아래층부터예요. */
const LAYERS = ['shared', 'entities', 'features', 'widgets', 'pages', 'app'];
/** 조각으로 나누는 층이에요. */
const SLICED = ['entities', 'features', 'widgets', 'pages'];

/** `src` 아래에서 본 파일과 그 파일이 가져오는 `src` 안의 자리예요. */
const IMPORTS = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => /\.tsx?$/.test(file) && !file.startsWith('shared/api/generated/'))
  .flatMap((file) =>
    [...readFileSync(join(SRC, file), 'utf8').matchAll(/(?:from |import |import\()'(@\/|\.)([^']*)'/g)].map(
      ([, start, rest]) => ({
        file,
        from: start === '@/' ? rest : relative(SRC, resolve(SRC, dirname(file), start + rest)),
      }),
    ),
  );

const layerOf = (path: string): string => path.split('/')[0];
/** 조각의 자리예요. 조각으로 나누지 않는 층은 층이 곧 조각이에요. */
const sliceOf = (path: string): string =>
  path
    .split('/')
    .slice(0, SLICED.includes(layerOf(path)) ? 2 : 1)
    .join('/');

const crossing = IMPORTS.filter(({ file, from }) => sliceOf(file) !== sliceOf(from));

describe('화면의 층', () => {
  it('정해진 층만 있어요', () => {
    expect(readdirSync(SRC).sort()).toEqual([...LAYERS].sort());
  });

  it('위층은 아래층만 가져오고 같은 층의 다른 조각은 가져오지 않아요', () => {
    expect(
      crossing.filter(({ file, from }) => LAYERS.indexOf(layerOf(from)) >= LAYERS.indexOf(layerOf(file))),
    ).toEqual([]);
  });

  it('다른 조각은 index.ts로 내놓은 것만 가져와요', () => {
    expect(crossing.filter(({ from }) => SLICED.includes(layerOf(from)) && from !== sliceOf(from))).toEqual(
      [],
    );
  });
});

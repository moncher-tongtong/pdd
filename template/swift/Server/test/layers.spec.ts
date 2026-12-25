import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptied } from './client.ts';

const SERVER = join(import.meta.dirname, '..');
const files = globSync('src/**/*.ts', { cwd: SERVER }).toSorted();
const read = (file: string): string => readFileSync(join(SERVER, file), 'utf8');
const featureOf = (file: string): string | undefined => /^src\/features\/([^/]+)\//.exec(file)?.[1];

/** SQL에서 테이블의 이름 바로 앞에 오는 말이에요. `FROM a, b`의 `b`도 찾아요. */
const BEFORE_TABLE = String.raw`(?:FROM|JOIN|USING)\s+(?:ONLY\s+)?(?:"?\w+"?(?:\s+\w+){0,2}\s*,\s*)*|INTO\s+|UPDATE\s+(?:ONLY\s+)?`;

/** 모양을 손으로 적은 자리예요. 따로 적은 타입, 메서드의 답, 메서드의 인자 순서예요. */
const WRITTEN_SHAPES = [
  /^(?:export )?(?:interface|type) \w[^;{]*\{/gm,
  /^ {2}(?:(?:async )?\w+\(.*)?\): (?:.*[<(&|,]\s*)?\{/gm,
  /^ {2}(?:async )?\w+\((?:[^(){]*,)?\s*(?:\{[^}]*\}|\w+)\??: (?:[^\n)]*[<(&|] ?)?\{/gm,
];

/** 상대 경로로 가져온 파일을 `Server`에서 본 경로로 풀어요. */
const imports = (file: string): string[] =>
  [...read(file).matchAll(/\bfrom '(\.[^']+)'/g)].map(([, path = '']) =>
    relative(SERVER, join(SERVER, dirname(file), path)),
  );

const crossed = (from: string[], allowed: (to: string, from: string) => boolean): string[] =>
  from.flatMap((file) =>
    imports(file)
      .filter((to) => !allowed(to, file))
      .map((to) => `${file} -> ${to}`),
  );

describe('LayersServerTests', () => {
  it('기능의 파일은 기능 이름으로 시작하고, 요청을 받는 자리와 테스트가 있어요', () => {
    const features = new Set(files.map(featureOf).filter((name) => name !== undefined));
    for (const name of features) {
      const own = files.filter((file) => featureOf(file) === name).map((file) => basename(file));
      expect(
        own.filter((file) => !file.startsWith(`${name}.`) && !file.startsWith(`${name}-`)),
      ).toEqual([]);
      expect(own).toEqual(expect.arrayContaining([`${name}.routes.ts`, `${name}.spec.ts`]));
      expect(read('src/app.ts')).toContain(`./features/${name}/${name}.routes.ts`);
    }
  });

  it('기능은 자기 폴더와 core, 다른 기능의 interface만 가져와요', () => {
    const code = files.filter((file) => featureOf(file) && !file.endsWith('.spec.ts'));
    const isAllowed = (to: string, from: string): boolean =>
      to.startsWith('src/core/') ||
      featureOf(to) === featureOf(from) ||
      to.endsWith('.interface.ts');
    expect(crossed(code, isAllowed)).toEqual([]);
  });

  it('core는 기능과 앱을 몰라요', () => {
    const core = files.filter((file) => file.startsWith('src/core/') && !file.endsWith('.spec.ts'));
    expect(crossed(core, (to) => to.startsWith('src/core/'))).toEqual([]);
  });

  it('데이터베이스는 store만 읽고 써요', () => {
    const others = files.filter((file) => featureOf(file) && !/\.(store|spec)\.ts$/.test(file));
    expect(others.filter((file) => /\bdatabase\b|'pg'/.test(read(file)))).toEqual([]);
  });

  it('store는 주고받는 모양을 다시 적지 않고 zod 스키마에서 z.infer로 얻어요', () => {
    const written = files
      .filter((file) => file.endsWith('.store.ts'))
      .flatMap((file) =>
        WRITTEN_SHAPES.flatMap((shape) =>
          [...read(file).matchAll(shape)].map(([found]) => `${file}: ${found}`),
        ),
      );
    expect(written).toEqual([]);
  });

  it('테이블 하나는 기능 하나만 읽고 써요', async () => {
    const database = await emptied();
    const { rows } = await database.query<{ table: string }>(
      `SELECT tablename AS table FROM pg_tables WHERE schemaname = 'public'`,
    );
    const shared = rows.flatMap(({ table }) => {
      const used = new RegExp(`\\b(?:${BEFORE_TABLE})(?:"?public"?\\.)?"?${table}\\b`, 'i');
      const stores = files.filter((file) => file.endsWith('.store.ts') && used.test(read(file)));
      const features = new Set(stores.map(featureOf));
      return features.size > 1 ? `${table}: ${[...features].join(', ')}` : [];
    });
    expect(shared).toEqual([]);
  });

  it('여러 번 쓰는 일은 하다가 던지면 되돌리는 transaction으로 묶어요', () => {
    const stores = files.filter((file) => file.endsWith('.store.ts'));
    expect(stores.filter((file) => /\b(BEGIN|COMMIT|ROLLBACK)\b/.test(read(file)))).toEqual([]);
  });

  it('테스트 파일마다 이름이 ServerTests로 끝나는 describe 하나에 한국어 이름으로 적어요', () => {
    for (const file of files.filter((path) => path.endsWith('.spec.ts'))) {
      const source = read(file);
      expect([file, source.match(/^\s*describe\b/gm)?.length]).toEqual([file, 1]);
      expect(source).toMatch(/^describe\('[A-Z]\w*ServerTests', \(\) => \{$/m);
      const names = [
        ...source.matchAll(/^ {2}it(?:\.\w+)*\((?:\[[\s\S]*?\]\)\()?\s*(['"`])(.*?)\1/gm),
      ];
      expect([file, names.filter(([, , name = '']) => !/[가-힣]/.test(name))]).toEqual([file, []]);
    }
  });

  it('이미 내놓은 migration은 고치지 않고 다음 번호로 더해요', () => {
    const names = globSync('migrations/*', { cwd: SERVER })
      .map((path) => basename(path))
      .toSorted();
    const numbers = names.map((name) => /^(\d{4})-[a-z0-9-]+\.sql$/.exec(name)?.[1]);
    expect(numbers).toEqual(names.map((_, index) => String(index + 1).padStart(4, '0')));
    expect(changedMigrations()).toEqual([]);
  });

  it('검사를 끄지 않아요', () => {
    expect(
      files.filter((file) => /(oxlint|eslint|prettier)-(disable|ignore)/.test(read(file))),
    ).toEqual([]);
  });
});

/** `main`에 있는 migration 가운데 고치거나 지운 것이에요. 이미 쌓인 데이터는 다시 만들 수 없어요. */
function changedMigrations(): string[] {
  const git = (...args: string[]): string =>
    execFileSync('git', args, {
      cwd: SERVER,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  let base: string;
  try {
    base = git('merge-base', 'HEAD', 'main').trim();
  } catch {
    return [];
  }
  return git('diff', '--name-only', '--no-renames', '--diff-filter=MD', base, '--', 'migrations')
    .split('\n')
    .filter(Boolean);
}

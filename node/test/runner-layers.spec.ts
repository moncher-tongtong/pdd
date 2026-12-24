import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const SRC = join(import.meta.dirname, '../src');

/** `from`은 패키지면 이름 그대로, 파일이면 `src` 아래의 자리예요. */
const importsOf = (file: string): { isType: boolean; from: string }[] =>
  [
    ...readFileSync(join(SRC, file), 'utf8').matchAll(
      /^(?:import|export)( type)? [^;']*from '([^']+)'|import\('([^']+)'\)/gm,
    ),
  ].map(([, type, named, loaded]) => {
    const from = named ?? loaded;
    const isFile = from.startsWith('.');
    return {
      isType: type !== undefined,
      from: isFile ? relative(SRC, resolve(SRC, dirname(file), from)).replace(/\.js$/, '.ts') : from,
    };
  });

describe('러너의 층', () => {
  it('러너 밖에서는 서버와 러너의 약속만 가져와요', () => {
    const reached = (readdirSync(SRC, { recursive: true }) as string[])
      .filter((file) => file.endsWith('.ts') && !file.startsWith('runner/'))
      .flatMap((file) => importsOf(file).map(({ from }) => ({ file, from })))
      .filter(({ from }) => from.startsWith('runner/'));
    expect(reached.filter(({ from }) => from !== 'runner/runner.contract.ts')).toEqual([]);
  });

  it('러너는 서버 없이 떠서 NestJS도 SQLite도 싣지 않아요', () => {
    const loaded = new Set(['runner/main.ts']);
    for (const file of loaded)
      if (file.endsWith('.ts')) for (const { isType, from } of importsOf(file)) if (!isType) loaded.add(from);
    expect([...loaded]).toContain('infrastructure/workspace/git-app-workspace.ts');
    expect([...loaded].filter((from) => /^@nestjs\/|sqlite/.test(from))).toEqual([]);
  });
});

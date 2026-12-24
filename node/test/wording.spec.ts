import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(import.meta.dirname, '../src');

/** 앞말의 받침에 따라 달라지는 조사예요. 무엇이 들어올지 모르는 자리 뒤에 붙이면 절반은 틀려요. */
const PARTICLE = /\$\{[^}]+\}(?:을|를|이|가|은|는|와|과|으로|로)(?![가-힣])/g;

describe('사람이 읽는 글', () => {
  it('끼워 넣은 말 바로 뒤에 받침을 따지는 조사를 붙이지 않아요', () => {
    const files = (readdirSync(SRC, { recursive: true }) as string[]).filter(
      (file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'),
    );
    const found = files.flatMap((file) => readFileSync(join(SRC, file), 'utf8').match(PARTICLE) ?? []);
    expect(found).toEqual([]);
  });
});

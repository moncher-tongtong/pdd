import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');

/** 앞말의 받침에 따라 달라지는 조사예요. 무엇이 들어올지 모르는 자리 뒤에 붙이면 절반은 틀려요. */
const PARTICLE = /\$\{[^}]+\}(?:을|를|이|가|은|는|와|과|으로|로)(?![가-힣])/g;

/** 처음 보는 사람이 무슨 뜻인지 헷갈리는 말과, 화면에서 대신 쓰는 말이에요. */
const UNCLEAR: [RegExp, string][] = [
  [/잇[기는지고]|이은(?![가-힣])|이어[져졌]/, '연결하다'],
  [/닿지/, '연결하지'],
  [/까닭/, '이유'],
  [/물음(?!표)/, '질문'],
  [/이야기/, '대화'],
  [/열쇠/, '키'],
  [/손님/, '게스트'],
  [/돌려보[내냈낸]/, '수정을 요청하다'],
  [/거[둠둬뒀]/, '취소하다'],
  [/되살[리려린]/, '복원하다'],
  [/저절로/, '자동으로'],
  [/뼈대/, '템플릿'],
  [/(?<!복)사본/, '복사본'],
];

/** `folder` 아래의 코드예요. */
const sourcesIn = (folder: string): string[] =>
  (readdirSync(join(ROOT, folder), { recursive: true }) as string[])
    .filter((file) => /\.(ts|tsx|swift)$/.test(file) && !file.endsWith('.spec.ts'))
    .map((file) => join(folder, file));

const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');

/** 주석과 API 설명은 개발자만 봐서 빼요. */
const isShown = (line: string): boolean => !/^\s*(\/\/|\/?\*|\{\/\*)|summary: /.test(line);

describe('사람이 읽는 글', () => {
  it('끼워 넣은 말 바로 뒤에 받침을 따지는 조사를 붙이지 않아요', () => {
    expect(sourcesIn('node/src').flatMap((file) => read(file).match(PARTICLE) ?? [])).toEqual([]);
  });

  it('앱과 운영자 화면에는 헷갈리는 말을 쓰지 않아요', () => {
    const files = ['node/src', 'admin/src', 'app/App/Sources']
      .flatMap(sourcesIn)
      .filter((file) => !/\/(cli|dto)\//.test(file));
    const found = files.flatMap((file) =>
      read(file)
        .split('\n')
        .filter(isShown)
        .flatMap((line) =>
          UNCLEAR.filter(([word]) => word.test(line)).map(
            ([, better]) => `${file}: ${line.trim()} → ${better}`,
          ),
        ),
    );
    expect(found).toEqual([]);
  });
});

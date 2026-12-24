import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rolldown } from 'rolldown';
import type { InputOptions } from 'rolldown';
import { loadConfig } from 'rolldown/config';

const ROOT = join(import.meta.dirname, '../..');
const NODE = join(ROOT, 'node');

/** `rolldown.config.mjs`가 `dist/<시작점>.js`마다 묶는 `src` 아래의 파일과 패키지예요. 빌드하지 않아도 보게 `src`에서 묶어요. */
async function bundled(): Promise<Record<string, string[]>> {
  const configs = (await loadConfig(join(NODE, 'rolldown.config.mjs'))) as InputOptions[];
  const found = configs.map(async (config) => {
    const input = (config.input as string).replace(/^dist\/(.+)\.js$/, 'src/$1.ts');
    await using build = await rolldown({
      ...config,
      input,
      cwd: NODE,
      resolve: { extensionAlias: { '.js': ['.ts', '.js'] } },
    });
    const { output } = await build.generate();
    const files = output.flatMap((chunk) => (chunk.type === 'chunk' ? chunk.moduleIds : []));
    return [input, files.map((file) => file.replace(`${NODE}/`, ''))] as const;
  });
  return Object.fromEntries(await Promise.all(found));
}

describe('내놓는 것', () => {
  it('내놓는 묶음에는 개발용 로그인이 없어요', async () => {
    const bundles = await bundled();
    for (const [input, files] of Object.entries(bundles)) {
      expect(files).toContain(input);
      expect(files.filter((file) => file.startsWith('src/dev/'))).toEqual([]);
    }
    // 올려서 운영할 서버에는 고객의 Mac에서 하는 일도 없어요.
    const onMac =
      /^src\/(cli|runner)\/|^src\/infrastructure\/(agent|claude|codex|process|remote|workspace)\//;
    expect(bundles['src/hosted.ts'].filter((file) => onMac.test(file))).toEqual([]);
  });

  it('이미지의 Node는 mise.toml과 같은 버전이에요', () => {
    const [, version] = /^node = "(.+)"$/m.exec(readFileSync(join(ROOT, 'mise.toml'), 'utf8'))!;
    const images = readFileSync(join(ROOT, 'Dockerfile'), 'utf8').matchAll(/^FROM (?:.*\/)?node:(\S+)/gm);
    expect([...images].map(([, tag]) => tag)).toEqual([`${version}-slim`]);
  });
});

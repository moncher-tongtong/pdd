import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ContractReader } from './client-contract.js';
import { MARK, swiftFiles } from './client-swift.js';
import type { OpenApi } from '../utils/api-change.util.js';
import { usage } from './usage.js';

export async function client(args: string[]): Promise<number> {
  const [source, folder, ...extra] = parseArgs({ args, allowPositionals: true }).positionals;
  if (!folder || extra.length) return usage();

  let document: OpenApi;
  try {
    document = JSON.parse(await readFile(source, 'utf8')) as OpenApi;
  } catch (error) {
    console.error(`${source}: JSON으로 읽지 못했어요 (${(error as Error).message})`);
    return 1;
  }
  if (!document.openapi?.startsWith('3.1')) {
    console.error(`${source}: OpenAPI 3.1이 아니에요. 서버에서 getOpenAPI31Document로 내놓아요`);
    return 1;
  }
  const reader = new ContractReader(document);
  const contract = reader.read();
  if (reader.problems.length) {
    console.error(`${source}: Swift로 옮기지 못한 곳 ${reader.problems.length}개. 서버를 고치고 다시 해요`);
    for (const problem of reader.problems) console.error(`  ${problem}`);
    return 1;
  }

  const files = swiftFiles(contract);
  const existing = await swiftIn(folder);
  const foreign = [...existing].filter(([, text]) => !text.startsWith(MARK)).map(([path]) => path);
  if (foreign.length) {
    console.error(`${folder}: 만든 코드만 두는 폴더예요. 직접 적은 파일을 다른 모듈로 옮기고 다시 해요`);
    for (const path of foreign) console.error(`  ${join(folder, path)}`);
    return 1;
  }
  // 내용이 같은 파일까지 다시 적으면 Xcode가 모듈을 다시 빌드해요.
  const changed = [...files].filter(([path, text]) => existing.get(path) !== text);
  for (const [path, text] of changed) await writeFile(join(folder, path), text);
  const stale = [...existing.keys()].filter((path) => !files.has(path));
  for (const path of stale) await rm(join(folder, path));
  console.log(
    `${folder}: Swift 파일 ${files.size}개. 새로 적은 파일 ${changed.length}개, 지운 파일 ${stale.length}개`,
  );
  return 0;
}

/** 내놓을 두 폴더에 이미 있는 Swift 파일의 경로와 글이에요. 폴더가 없으면 만들어요. */
async function swiftIn(folder: string): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  for (const part of ['Sources', 'Testing']) {
    await mkdir(join(folder, part), { recursive: true });
    for (const name of await readdir(join(folder, part))) {
      if (!name.endsWith('.swift')) continue;
      found.set(join(part, name), await readFile(join(folder, part, name), 'utf8'));
    }
  }
  return found;
}

import { readFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { appAt } from '../app.module.js';
import { CodeStructureService } from '../features/code-structure/code-structure.service.js';
import { ProductDefinitionService } from '../features/product-definition/product-definition.service.js';
import { ProductMapService } from '../features/product-map/product-map.service.js';
import { here } from '../place.js';

function read(path: string | number, name: string): { value?: unknown; problems: string[] } {
  try {
    return { value: JSON.parse(readFileSync(path, 'utf8')), problems: [] };
  } catch (error) {
    return { problems: [`${name}: JSON으로 읽지 못했어요 (${(error as Error).message})`] };
  }
}

/**
 * 코드와 맵이 맞지 않는 곳을 돌려줘요. 구조는 파일을 주지 않으면 표준 입력에서 읽어요.
 *
 * 서버를 띄우지 않고 서버와 같은 서비스에 넣어 물어서, 화면에 나오는 문제와 늘 같아요.
 */
export async function check(definitionPath: string, structurePath?: string): Promise<string[]> {
  const definition = read(definitionPath, definitionPath);
  const structure = read(structurePath ?? 0, structurePath ?? '표준 입력');
  const unread = [...definition.problems, ...structure.problems];
  if (unread.length) return unread;
  const app = await NestFactory.createApplicationContext(appAt(here()), { logger: false });
  try {
    app.get(ProductDefinitionService).receive(definition.value);
    const broken = app.get(CodeStructureService).receive(structure.value);
    if (broken.length) return broken.map((error) => `스캐너가 보낸 구조 ${error}`);
    return app.get(ProductMapService).charted().problems;
  } finally {
    await app.close();
  }
}

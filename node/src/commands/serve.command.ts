import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../app.module.js';
import { CodeStructureService } from '../features/code-structure/code-structure.service.js';

/** 띄운 주소를 돌려줘요. `scans`면 앱의 코드를 읽는 스캐너도 함께 띄워요. */
export async function serve(port: number, host: string, scans: boolean): Promise<string> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // 맵의 변경을 기다리는 화면이 붙어 있어도 바로 꺼져요.
    forceCloseConnections: true,
    logger: ['fatal', 'error', 'warn'],
  });
  app.enableShutdownHooks([], { useProcessExit: true });
  // 기능이 많은 앱은 정의와 구조가 기본 크기인 100KB를 넘어요.
  app.useBodyParser('json', { limit: '20mb' });
  app.useStaticAssets(join(import.meta.dirname, '..', 'client'));
  await app.listen(port, host);
  const { port: opened } = app.getHttpServer().address() as { port: number };
  const url = `http://${host}:${opened}`;
  if (scans) void app.get(CodeStructureService).scan(url);
  return url;
}

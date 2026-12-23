import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../app.module.js';

export async function serve(port: number, host: string): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // 맵의 변경을 기다리는 화면이 붙어 있어도 바로 꺼져요.
    forceCloseConnections: true,
  });
  app.enableShutdownHooks();
  // 기능이 많은 앱은 정의와 구조가 기본 크기인 100KB를 넘어요.
  app.useBodyParser('json', { limit: '20mb' });
  app.useStaticAssets(join(import.meta.dirname, '..', 'client'));
  await app.listen(port, host);
  console.log(`http://${host}:${port} 에서 맵을 보여 줘요. 끄려면 Ctrl-C를 눌러요.`);
}

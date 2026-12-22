import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../app.module.js';
import { FeatureRequestService } from '../features/feature-request/feature-request.service.js';

export async function serve(port: number, host: string): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useStaticAssets(join(import.meta.dirname, '..', 'client'));
  await app.listen(port, host);
  const requests = app.get(FeatureRequestService);
  requests.resume();
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      requests.stop();
      process.exit();
    });
  }
  console.log(`http://${host}:${port} 에서 맵을 보여 줘요. 끄려면 Ctrl-C를 눌러요.`);
}

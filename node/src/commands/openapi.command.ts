import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { appAt } from '../app.module.js';
import { here } from '../place.js';

/** 서버가 받고 내놓는 것을 OpenAPI로 적어요. 화면의 API 코드는 이것에서 만들어요. */
export function describe(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('PDD')
    .setDescription('스캐너가 보낸 구조에 제품 정의를 입혀 맵을 내놓아요.')
    .setVersion('0.0.4')
    .build();
  return SwaggerModule.createDocument(app, config);
}

export async function openapi(): Promise<OpenAPIObject> {
  const app = await NestFactory.create(appAt(here()), { logger: false });
  const document = describe(app);
  await app.close();
  return document;
}

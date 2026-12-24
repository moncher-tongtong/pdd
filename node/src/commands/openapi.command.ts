import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { askEmpty } from '../empty-project.js';

/** 앱이 받고 내놓는 것을 OpenAPI로 적어요. 앱의 API 코드는 이것에서 만들어요. */
export function describe(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('PDD')
    .setDescription('스캐너가 보낸 구조에 제품 정의를 입혀 맵을 내놓아요.')
    .setVersion('0.0.4')
    .build();
  return SwaggerModule.createDocument(app, config);
}

/** 로그인과 프로젝트의 목록은 `server`에, 프로젝트 안의 일은 `project`에, 운영자가 하는 일은 `admin`에 적어요. */
export const openapi = (of: 'server' | 'project' | 'admin'): Promise<OpenAPIObject> =>
  askEmpty((project, server, admin) => describe({ project, server, admin }[of]));

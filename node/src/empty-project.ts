import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Place, Root } from './place.js';
import { ProjectApps } from './project-apps.js';
import { serverAt } from './server.module.js';

/** 아무것도 없는 프로젝트를 하나 띄워서 묻고 치워요. 이 컴퓨터에서 쓰던 데이터와 앱 저장소는 건드리지 않아요. */
export async function askEmpty<Answer>(
  question: (project: INestApplication, server: INestApplication) => Answer,
): Promise<Answer> {
  const folder = mkdtempSync(join(tmpdir(), 'pdd-empty-'));
  const server = await NestFactory.create(serverAt(new Root(folder)), { logger: false });
  try {
    const { app } = await server.get(ProjectApps).opened(new Place('', folder, join(folder, 'project')));
    return question(app, server);
  } finally {
    await server.close();
    rmSync(folder, { recursive: true });
  }
}

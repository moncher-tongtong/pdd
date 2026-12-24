import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Place } from './place.js';
import { ProjectApps } from './project-apps.js';
import { serverAt } from './server.module.js';
import { Settings } from './settings.js';

/** 아무도 로그인하지 않아서 부르지 않는 주소예요. */
const NOWHERE = 'http://nowhere.invalid';

/** 아무것도 없는 프로젝트를 하나 띄워서 묻고 치워요. 이 컴퓨터에서 쓰던 데이터와 앱 저장소는 건드리지 않아요. */
export async function askEmpty<Answer>(
  question: (project: INestApplication, server: INestApplication) => Answer,
): Promise<Answer> {
  const folder = mkdtempSync(join(tmpdir(), 'pdd-empty-'));
  const settings = new Settings(folder, NOWHERE, { id: '', secret: '', web: NOWHERE, api: NOWHERE });
  const server = await NestFactory.create(serverAt(settings), { logger: false });
  try {
    const { app } = await server.get(ProjectApps).opened(new Place('', '', folder, join(folder, 'project')));
    return question(app, server);
  } finally {
    await server.close();
    rmSync(folder, { recursive: true });
  }
}

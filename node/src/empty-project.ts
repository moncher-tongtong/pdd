import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { adminAt } from './admin.module.js';
import { SharedDatabase } from './infrastructure/sqlite/shared-database.js';
import { Place } from './place.js';
import { ProjectApps } from './project-apps.js';
import { serverAt } from './server.module.js';
import { Settings } from './settings.js';

/** 아무도 로그인하지 않아서 부르지 않는 주소예요. */
const NOWHERE = 'http://nowhere.invalid';

/** 아무것도 없는 프로젝트를 하나 띄워서 묻고 치워요. 이 컴퓨터에서 쓰던 데이터는 건드리지 않아요. */
export async function askEmpty<Answer>(
  question: (project: INestApplication, server: INestApplication, admin: INestApplication) => Answer,
): Promise<Answer> {
  const folder = mkdtempSync(join(tmpdir(), 'pdd-empty-'));
  const settings = new Settings(
    folder,
    NOWHERE,
    { id: '', secret: '', web: NOWHERE, api: NOWHERE, actions: NOWHERE },
    { url: NOWHERE, operators: [] },
  );
  const server = await NestFactory.create(serverAt(settings), { logger: false });
  const projects = server.get(ProjectApps);
  const admin = await NestFactory.create(adminAt(settings, server.get(SharedDatabase), projects), {
    logger: false,
  });
  try {
    const { app } = await projects.opened(new Place('', '', join(folder, 'project')));
    return question(app, server, admin);
  } finally {
    await admin.close();
    await server.close();
    rmSync(folder, { recursive: true });
  }
}

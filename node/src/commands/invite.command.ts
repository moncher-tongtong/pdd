import { NestFactory } from '@nestjs/core';
import { appAt } from '../app.module.js';
import { AccountService } from '../features/account/account.service.js';
import { TeamService } from '../features/team/team.service.js';
import { here } from '../place.js';

/** 비밀번호를 잊은 주인이 다시 정할 초대 코드예요. 서버를 띄운 컴퓨터에서 앱 저장소를 열 수 있는 사람만 받아요. */
export async function invite(): Promise<string> {
  const app = await NestFactory.createApplicationContext(appAt(here()), { logger: false });
  try {
    return app.get(AccountService).invite(app.get(TeamService).find().me).code;
  } finally {
    await app.close();
  }
}

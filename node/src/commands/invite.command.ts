import { NestFactory } from '@nestjs/core';
import { AccountService, actor, asOwner } from '../features/account/account.service.js';
import { home } from '../place.js';
import { serverAt } from '../server.module.js';

/** 비밀번호를 잊은 주인이 다시 정할 초대 코드예요. 서버의 데이터를 읽을 수 있는 사람만 받아요. 아직 계정이 없으면 없어요. */
export async function invite(): Promise<string | undefined> {
  const server = await NestFactory.createApplicationContext(serverAt(home()), { logger: false });
  try {
    const accountService = server.get(AccountService);
    return asOwner(() => {
      if (accountService.session(actor()).state === 'new') return undefined;
      return accountService.invite(actor(), actor()).code;
    });
  } finally {
    await server.close();
  }
}

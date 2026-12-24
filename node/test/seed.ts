import type { INestApplicationContext } from '@nestjs/common';
import { fakeId } from '../src/dev/fake-github.js';
import { acting, hashOf } from '../src/features/account/account.service.js';
import { SESSION_SECONDS } from '../src/features/account/constants/account.constant.js';
import { AccountRepository } from '../src/features/account/interfaces/account-repository.interface.js';
import { OrganizationService } from '../src/features/organization/organization.service.js';
import { RunnerService } from '../src/features/runner/runner.service.js';
import { secret } from '../src/features/sign-in/sign-in.service.js';
import { newId } from '../src/utils/id.util.js';

export interface Seed {
  /** 민지의 id예요. */
  person: string;
  /** 민지가 관리하는 조직의 첫 워크스페이스예요. */
  workspace: string;
}

/** 앱에서 만드는 순서를 거치지 않고 프로젝트를 바로 만들게, 가짜 GitHub의 민지와 그 조직을 만들어요. */
export function seeded(app: INestApplicationContext): Seed {
  const person = newId();
  app
    .get<AccountRepository>(AccountRepository)
    .keep({ id: person, name: '민지', login: 'minji' }, fakeId('minji'));
  const { workspace } = acting.run({ member: person }, () =>
    app.get(OrganizationService).create({ name: '민지네' }),
  );
  return { person, workspace };
}

/** 앱이 하는 대로 로그인한 `person`의 Mac을 알리고, 그 Mac의 러너가 쓸 열쇠를 돌려줘요. */
export function admitted(app: INestApplicationContext, person: string, mac: string, name: string): string {
  const session = { hash: hashOf(secret()), person, expiresAt: Date.now() / 1000 + SESSION_SECONDS };
  app.get<AccountRepository>(AccountRepository).addSession(session);
  return app.get(RunnerService).admit(mac, { name }, session).token;
}

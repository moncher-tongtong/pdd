import type { INestApplicationContext } from '@nestjs/common';
import { acting, hashOf } from '../features/account/account.service.js';
import { SESSION_SECONDS } from '../features/account/constants/account.constant.js';
import { AccountRepository } from '../features/account/interfaces/account-repository.interface.js';
import { DirectoryService } from '../features/directory/directory.service.js';
import { OrganizationService } from '../features/organization/organization.service.js';
import { RunnerService } from '../features/runner/runner.service.js';
import { secret } from '../features/sign-in/sign-in.service.js';
import { newId } from '../utils/id.util.js';
import { fakeId } from './fake-github.js';

export interface Seed {
  /** 민지의 id예요. */
  person: string;
  /** 민지가 관리하는 조직의 첫 워크스페이스예요. */
  workspace: string;
}

/** 앱에서 만드는 순서를 거치지 않고 프로젝트를 바로 만들게, 가짜 GitHub의 민지와 그 조직을 만들어요. 이미 있으면 그대로 써요. */
export function seeded(app: INestApplicationContext): Seed {
  const accounts = app.get<AccountRepository>(AccountRepository);
  const known = accounts.personWith(fakeId('minji'));
  const person = known?.id ?? newId();
  if (!known) accounts.keep({ id: person, name: '민지', login: 'minji' }, fakeId('minji'));
  const { organizations } = app.get(DirectoryService).find(person);
  const mine = organizations.find(({ manages, problem }) => manages && !problem);
  const workspace =
    mine?.workspaces[0].id ??
    acting.run({ member: person }, () => app.get(OrganizationService).create({ name: '민지네' }).workspace);
  return { person, workspace };
}

/** 앱이 하는 대로 로그인한 `person`의 Mac을 알리고, 그 Mac의 러너가 쓸 열쇠를 돌려줘요. */
export function admitted(app: INestApplicationContext, person: string, mac: string, name: string): string {
  const session = { hash: hashOf(secret()), person, expiresAt: Date.now() / 1000 + SESSION_SECONDS };
  app.get<AccountRepository>(AccountRepository).addSession(session);
  return app.get(RunnerService).admit(mac, { name }, session).token;
}

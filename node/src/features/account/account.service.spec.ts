import type { Request } from 'express';
import { teamIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import type { GitHubUser } from '../sign-in/interfaces/github.interface.js';
import { challengeOf } from '../sign-in/sign-in.service.js';
import type { TeamService } from '../team/team.service.js';
import { AccountService, acting, actor } from './account.service.js';
import { OWNER, SESSION_COOKIE } from './constants/account.constant.js';

const minji = { id: 1, login: 'minji', name: '민지' };
const jimin = { id: 2, login: 'jimin', name: '지민' };

const DAY = 24 * 60 * 60 * 1000;

let team: TeamService;
let directory: SqliteDirectoryRepository;
let accounts: AccountService;
beforeEach(() => {
  const database = new SharedDatabase(':memory:');
  team = teamIn(database);
  directory = new SqliteDirectoryRepository(database);
  const teams = new SqliteTeamRepository(database);
  accounts = new AccountService(new SqliteAccountRepository(database), directory, teams);
});
afterEach(() => void vi.useRealTimers());

const later = (milliseconds: number): void =>
  void vi.useFakeTimers({ now: Date.now() + milliseconds, toFake: ['Date'] });

/** GitHub에서 돌아온 앱이 로그인하고 받은 토큰과 그 사람의 id예요. */
function signIn(user: GitHubUser): { token: string; id: string } {
  const code = accounts.welcome(user, challengeOf('verifier'));
  const { token, session } = accounts.signIn({ code, verifier: 'verifier' });
  return { token, id: session.me!.id };
}

const caller = (token?: string): string | undefined =>
  accounts.callerOf({ headers: { cookie: token && `theme=dark; ${SESSION_COOKIE}=${token}` } } as Request);

/** 프로젝트에만 들어올 자리를 하나 더하고 그 자리의 초대 코드를 만들어요. */
function seat(name: string): { id: string; code: string } {
  const { id } = team.addMember({ name, roles: [], manages: false, guest: true });
  return { id, code: accounts.invite(id, OWNER).code };
}

describe('계정', () => {
  it('누가 시켰는지 모르는 일에서 사람을 찾으면 실패해요', () => {
    expect(actor()).toBe(OWNER);
    expect(() => acting.exit(actor)).toThrow('로그인해야 해요.');
    expect(() => acting.run({}, actor)).toThrow('로그인해야 해요.');
  });

  it('처음 로그인한 사람이 서버를 띄운 사람의 자리를 맡고, 그다음 사람은 어디에도 들어가 있지 않아요', () => {
    expect(caller()).toBeUndefined();
    const first = signIn(minji);
    expect(first.id).toBe(OWNER);
    expect(caller(first.token)).toBe(OWNER);
    expect(team.find().members).toMatchObject([{ id: OWNER, name: '민지', login: 'minji' }]);
    const next = signIn(jimin);
    expect(caller(next.token)).toBe(next.id);
    expect(directory.isSeated(next.id)).toBe(false);
  });

  it('GitHub에 이름을 적지 않은 사람은 GitHub에서 쓰는 이름으로 불러요', () => {
    const { id } = signIn({ id: 3, login: 'harin' });
    expect(accounts.session(id)).toEqual({ me: { id, name: 'harin', login: 'harin' } });
  });

  it('초대받은 자리에는 로그인한 계정으로 들어가고, 코드는 한 번만 쓸 수 있어요', () => {
    signIn(minji);
    const { id } = signIn(jimin);
    const developer = team.addRole({ label: '개발' }).roles[1].id;
    const { id: empty, code } = seat('새 사람');
    team.editMember(empty, { roles: [developer], manages: true });
    expect(accounts.accept({ code }, id)).toEqual({ project: 'shop' });
    expect(team.find().members).toMatchObject([
      { id: OWNER },
      { id, name: '지민', login: 'jimin', roles: [developer], manages: true },
    ]);
    expect(() => accounts.accept({ code }, id)).toThrow('쓸 수 없는 초대 코드');
  });

  it('자리를 이어받으면 워크스페이스에서도 더 높은 쪽을 따라요', () => {
    signIn(minji);
    const { id } = signIn(jimin);
    const { id: empty, code } = seat('지민');
    const [workspace] = directory.workspaces();
    const members = [...workspace.members, { id: empty, manages: true }, { id, manages: false }];
    directory.keepWorkspace({ ...workspace, members });
    accounts.accept({ code }, id);
    expect(directory.workspaces()[0].members).toEqual([
      { id: OWNER, manages: true },
      { id, manages: true },
    ]);
  });

  it('누가 들어왔고 누구의 초대가 아직 남았는지 알리고, 들어온 사람은 초대하지 못해요', () => {
    signIn(minji);
    const { id } = signIn(jimin);
    accounts.accept({ code: seat('지민').code }, id);
    const late = team.addMember({ name: '하린', roles: [], manages: false }).id;
    const { expiresAt } = accounts.invite(late, OWNER);
    const blocked = '이미 들어온 사람이에요.';
    expect(team.people().people).toMatchObject([
      { id: OWNER, opened: true, blocked },
      { id, opened: true, blocked },
      { id: late, opened: false, invitedUntil: expiresAt },
    ]);
    expect(team.people().people[2].blocked).toBeUndefined();
    expect(() => accounts.invite(id, OWNER)).toThrow(blocked);
    later(8 * DAY);
    expect(team.people().people[2].invitedUntil).toBeUndefined();
  });

  it('기한이 지난 로그인과 초대, 팀에서 빠진 사람의 초대는 받지 않아요', () => {
    signIn(minji);
    const { id, token } = signIn(jimin);
    const [late, gone] = [seat('하린'), seat('서연')];
    team.removeMember(gone.id);
    expect(() => accounts.accept({ code: gone.code }, id)).toThrow('쓸 수 없는 초대 코드');
    later(91 * DAY);
    expect(caller(token)).toBeUndefined();
    expect(() => accounts.accept({ code: late.code }, id)).toThrow('쓸 수 없는 초대 코드');
  });
});

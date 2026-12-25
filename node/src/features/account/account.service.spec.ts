import type { Request } from 'express';
import { act, MANAGER, projectIn, teamIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteAdminRepository } from '../../infrastructure/sqlite/sqlite-admin.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import type { GitHubUser } from '../sign-in/interfaces/github.interface.js';
import { challengeOf } from '../sign-in/sign-in.service.js';
import type { TeamService } from '../team/team.service.js';
import { AccountService, acting, actor } from './account.service.js';
import { SESSION_COOKIE } from './constants/account.constant.js';

const minji = { id: 1, login: 'minji', name: '민지' };
const jimin = { id: 2, login: 'jimin', name: '지민' };

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

let database: SharedDatabase;
let admin: SqliteAdminRepository;
let team: TeamService;
let directory: SqliteDirectoryRepository;
let teams: SqliteTeamRepository;
let accounts: AccountService;
beforeEach(() => {
  database = new SharedDatabase(':memory:');
  admin = new SqliteAdminRepository(database);
  team = teamIn(database);
  directory = new SqliteDirectoryRepository(database);
  teams = new SqliteTeamRepository(database);
  accounts = new AccountService(new SqliteAccountRepository(database), directory, teams);
});
afterEach(() => void vi.useRealTimers());

const later = (milliseconds: number): void =>
  void vi.useFakeTimers({ now: Date.now() + milliseconds, toFake: ['Date'] });

/** GitHub에서 돌아온 앱이 로그인하고 받은 토큰과 그 사람의 id예요. */
function signIn(user: GitHubUser): { token: string; id: string } {
  const { code } = accounts.welcome(user, challengeOf('verifier')) as { code: string };
  const { token, session } = accounts.signIn({ code, verifier: 'verifier' });
  return { token, id: session.me!.id };
}

const caller = (token?: string): string | undefined =>
  accounts.callerOf({ headers: { cookie: token && `theme=dark; ${SESSION_COOKIE}=${token}` } } as Request);

/** 프로젝트에만 들어올 자리를 하나 더하고 그 자리의 초대 코드를 만들어요. */
function seat(name: string): { id: string; code: string } {
  const { id } = team.addMember({ name, roles: [], manages: false, guest: true });
  return { id, code: accounts.invite(id, MANAGER).code };
}

describe('계정', () => {
  it('누가 시켰는지 모르는 일에서 사람을 찾으면 실패해요', () => {
    expect(actor()).toBe(MANAGER);
    expect(() => acting.exit(actor)).toThrow('로그인해야 해요.');
    expect(() => acting.run({}, actor)).toThrow('로그인해야 해요.');
  });

  it('처음 로그인한 사람도 어디에도 들어가 있지 않고, 다시 로그인하면 같은 사람이에요', () => {
    expect(caller()).toBeUndefined();
    const { id, token } = signIn(minji);
    expect(caller(token)).toBe(id);
    expect(directory.isSeated(id)).toBe(false);
    expect(signIn(minji).id).toBe(id);
    expect(signIn(jimin).id).not.toBe(id);
  });

  it('GitHub에 이름을 적지 않은 사람은 GitHub 아이디으로 불러요', () => {
    const { id } = signIn({ id: 3, login: 'harin' });
    expect(accounts.session(id)).toEqual({ me: { id, name: 'harin', login: 'harin' } });
  });

  it('초대받은 자리에는 로그인한 계정으로 들어가고, 코드는 한 번만 쓸 수 있어요', () => {
    const { id } = signIn(jimin);
    const developer = team.addRole({ label: '개발' }).roles[3].id;
    const { id: empty, code } = seat('새 사람');
    team.editMember(empty, { roles: [developer], manages: true });
    expect(accounts.accept({ code }, id)).toEqual({ project: 'shop' });
    expect(team.find().members).toMatchObject([
      { id: MANAGER },
      { id, name: '지민', login: 'jimin', roles: [developer], manages: true },
    ]);
    expect(() => accounts.accept({ code }, id)).toThrow('쓸 수 없는 초대 코드');
  });

  it('초대받은 프로젝트가 여럿이면 보관하지 않은 것을 열게 하고, 보관한 것뿐이면 그것을 알려요', () => {
    const { id: empty, code } = seat('지민');
    const second = projectIn(database, 'apps', 'Second');
    const team = teams.latest(second.id);
    const members = [...team.members, { id: empty, name: '지민', roles: [], manages: false }];
    teams.add(second.id, { ...team, members }, MANAGER);
    const guest = seat('민지');
    directory.keepProject({ ...directory.project('shop')!, archivedAt: 1 });
    expect(accounts.accept({ code }, signIn(jimin).id)).toEqual({ project: second.id });
    expect(accounts.accept({ code: guest.code }, signIn(minji).id)).toEqual({ project: 'shop' });
  });

  it('초대 코드로 들어온 사람은 그 자리만 이어받아요', () => {
    const { id } = signIn(jimin);
    directory.addOrganization({ id: 'studio', name: '작업실', managers: [id], chiefs: [] });
    const design = { id: 'design', organization: 'studio', name: '디자인', members: [{ id, manages: true }] };
    directory.addWorkspace(design);
    accounts.accept({ code: seat('지민').code }, id);
    expect(directory.projectsOf(id)).toMatchObject([{ id: 'shop' }]);
    expect(directory.workspacesOf(id)).toEqual([design]);
    expect(directory.organizationsOf(id)).toMatchObject([
      { id: 'maker', managers: [MANAGER] },
      { id: 'studio', managers: [id] },
    ]);
  });

  it('자리를 이어받으면 워크스페이스와 조직에서도 더 높은 쪽을 따라요', () => {
    const { id } = signIn(jimin);
    const { id: empty, code } = seat('지민');
    const apps = directory.workspaceOf('shop');
    const members = [...apps.members, { id: empty, manages: true }, { id, manages: false }];
    directory.keepWorkspace({ ...apps, members });
    directory.keepOrganization({ id: 'maker', name: '메이커', managers: [MANAGER, empty], chiefs: [] });
    accounts.accept({ code }, id);
    expect(directory.workspaceOf('shop').members).toEqual([
      { id: MANAGER, manages: true },
      { id, manages: true },
    ]);
    expect(directory.organization('maker')?.managers).toEqual([MANAGER, id]);
    expect(directory.isSeated(empty)).toBe(false);
  });

  it('조직의 관리자 자리를 이어받을 초대 코드는 조직의 관리자만 만들어요', () => {
    const { id } = seat('지민');
    const harin = team.addMember({ name: '하린', roles: [], manages: true }).id;
    const apps = directory.workspaceOf('shop');
    const members = [id, harin].map((person) => ({ id: person, manages: true }));
    directory.keepWorkspace({ ...apps, members: [{ id: MANAGER, manages: true }, ...members] });
    expect(accounts.find(id, harin).blocked).toBeUndefined();
    directory.keepOrganization({ id: 'maker', name: '메이커', managers: [MANAGER, id], chiefs: [] });
    expect(() => accounts.invite(id, harin)).toThrow('모두 관리하는 사람만');
    expect(accounts.find(id, MANAGER).blocked).toBeUndefined();
  });

  it('코드를 만든 사람이 이제는 만들 수 없는 자리면 그 코드로 들어오지 못해요', () => {
    const { id } = signIn(jimin);
    const harin = team.addMember({ name: '하린', roles: [], manages: true }).id;
    const apps = directory.workspaceOf('shop');
    const maker = directory.organization('maker')!;
    const raised = (person: string, manages: boolean): void =>
      directory.keepWorkspace({ ...apps, members: [...apps.members, { id: person, manages }] });
    const changes: ((person: string) => void)[] = [
      (person) => directory.keepOrganization({ ...maker, managers: [MANAGER, person] }),
      (person) => raised(person, true),
      (person) => raised(person, false),
      () => team.editMember(harin, { roles: [], manages: false }),
    ];
    for (const change of changes) {
      const empty = team.addMember({ name: '지민', roles: [], manages: false, guest: true }).id;
      const { code, expiresAt } = accounts.invite(empty, harin);
      expect(accounts.find(empty, MANAGER).invitedUntil).toBe(expiresAt);
      change(empty);
      expect(accounts.find(empty, MANAGER).invitedUntil).toBeUndefined();
      expect(() => accounts.accept({ code }, id)).toThrow('쓸 수 없는 초대 코드');
      directory.keepOrganization(maker);
      directory.keepWorkspace(apps);
    }
    expect(directory.isSeated(id)).toBe(false);
  });

  it('누가 들어왔고 누구의 초대가 아직 남았는지 알리고, 들어온 사람은 초대하지 못해요', () => {
    const { id } = signIn(jimin);
    accounts.accept({ code: seat('지민').code }, id);
    const late = team.addMember({ name: '하린', roles: [], manages: false }).id;
    const { expiresAt } = accounts.invite(late, MANAGER);
    const blocked = '이미 로그인한 사람이라 초대 코드가 필요 없어요.';
    expect(team.people().people).toMatchObject([
      { id: MANAGER, opened: false },
      { id, opened: true, blocked },
      { id: late, opened: false, invitedUntil: expiresAt },
    ]);
    expect(team.people().people[2].blocked).toBeUndefined();
    expect(() => accounts.invite(id, MANAGER)).toThrow(blocked);
    later(8 * DAY);
    expect(team.people().people[2].invitedUntil).toBeUndefined();
  });

  it('운영자가 멈춘 사람이면 함께 있는 사람에게 알리고, 멈추거나 되살리면 열어 둔 목록도 바뀌어요', () => {
    const { id } = signIn(jimin);
    accounts.accept({ code: seat('지민').code }, id);
    const told = vi.fn();
    database.changes.subscribe(told);
    const suspended = (): (boolean | undefined)[] => team.people().people.map((person) => person.suspended);
    admin.suspendPerson(act(id));
    expect(suspended()).toEqual([undefined, true]);
    expect(told).toHaveBeenCalled();
    told.mockClear();
    admin.restorePerson(act(id));
    expect(suspended()).toEqual([undefined, undefined]);
    expect(told).toHaveBeenCalled();
  });

  it('기한이 지난 로그인과 초대, 팀에서 빠진 사람의 초대는 받지 않아요', () => {
    const { id, token } = signIn(jimin);
    const [late, gone] = [seat('하린'), seat('서연')];
    team.removeMember(gone.id);
    expect(() => accounts.accept({ code: gone.code }, id)).toThrow('쓸 수 없는 초대 코드');
    later(91 * DAY);
    expect(caller(token)).toBeUndefined();
    expect(() => accounts.accept({ code: late.code }, id)).toThrow('쓸 수 없는 초대 코드');
  });

  it('마지막으로 쓴 때를 한 시간에 한 번만 적고, 바뀌었다고 알리지 않아요', () => {
    later(0);
    const { id, token } = signIn(minji);
    const told = vi.fn();
    database.changes.subscribe(told);
    const seenAt = (): number | undefined => {
      caller(token);
      return admin.person(id)!.lastSeenAt;
    };
    const first = seenAt();
    expect(first).toBe(Date.now() / 1000);
    later(59 * MINUTE);
    expect(seenAt()).toBe(first);
    later(MINUTE);
    expect(seenAt()).toBe(Date.now() / 1000);
    expect(told).not.toHaveBeenCalled();
  });

  it('멈춘 사람은 로그인하지 못하고, 그 사람이 만든 초대와 멈춘 조직의 초대도 받지 않아요', () => {
    const { id } = signIn(jimin);
    const { id: empty, code } = seat('새 사람');
    admin.suspendPerson(act(MANAGER));
    expect(() => accounts.accept({ code }, id)).toThrow('쓸 수 없는 초대 코드');
    admin.restorePerson(act(MANAGER));

    const again = accounts.invite(empty, MANAGER).code;
    admin.suspendOrganization(act('maker'));
    expect(() => accounts.accept({ code: again }, id)).toThrow('쓸 수 없는 초대 코드');
    admin.restoreOrganization(act('maker'));
    expect(accounts.accept({ code: again }, id)).toEqual({ project: 'shop' });

    admin.suspendPerson(act(id));
    expect(accounts.welcome(jimin, challengeOf('verifier'))).toEqual({
      problem: '이용이 정지된 계정이에요. 서비스 운영자에게 문의해 주세요.',
    });
  });
});

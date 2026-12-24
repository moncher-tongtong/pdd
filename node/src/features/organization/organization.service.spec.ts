import { act, founded, MANAGER, NO_MAC, projectIn, settingsIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteAdminRepository } from '../../infrastructure/sqlite/sqlite-admin.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { AccountService, acting } from '../account/account.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { Project } from '../directory/entities/directory.entity.js';
import type { WorkspaceResponse } from '../directory/interfaces/directory-response.interface.js';
import { MembershipService } from '../membership/membership.service.js';
import { OrganizationService } from './organization.service.js';

const NEEDS = [{ role: 'planner', count: 1 }];

let accountRepository: SqliteAccountRepository;
let admin: SqliteAdminRepository;
let repository: SqliteDirectoryRepository;
let teams: SqliteTeamRepository;
let accounts: AccountService;
let directory: DirectoryService;
let membership: MembershipService;
let organizations: OrganizationService;
let id: string;
let shop: Project;
let cafe: Project;
let lab: string;
beforeEach(() => {
  const database = new SharedDatabase(':memory:');
  accountRepository = new SqliteAccountRepository(database);
  admin = new SqliteAdminRepository(database);
  repository = new SqliteDirectoryRepository(database);
  teams = new SqliteTeamRepository(database);
  accounts = new AccountService(accountRepository, repository, teams);
  const mutes = new SqliteMuteRepository(database);
  directory = new DirectoryService(repository, teams, accountRepository, mutes, settingsIn('/data'), NO_MAC);
  membership = new MembershipService(repository, accountRepository, accounts, directory);
  organizations = new OrganizationService(repository, teams, accountRepository, accounts, directory);
  const apps = founded(database);
  id = apps.organization;
  [shop, cafe] = ['Shop', 'Cafe'].map((name) => projectIn(database, apps.id, name));
  lab = membership.create({ organization: id, name: '연구소' }).id;
  directory.move(cafe.id, { workspace: lab }, MANAGER);
});

const as = <Result>(member: string, work: () => Result): Result => acting.run({ member }, work);

const workspacesOf = (person: string): WorkspaceResponse[] =>
  directory.find(person).organizations.flatMap(({ workspaces }) => workspaces);

/** 이 사람이 GitHub으로 로그인한 적이 있는 것으로 해요. */
const open = (person: string): void => {
  const { name } = accountRepository.person(person)!;
  accountRepository.keep({ id: person, name, login: person }, person.length);
};

/** 첫 워크스페이스의 구성원이고, 두 프로젝트에서 기획을 맡은 사람이에요. */
function planner(): string {
  const { id: person } = membership.add(shop.workspace, { name: '민지' });
  for (const project of [shop, cafe]) {
    const team = teams.latest(project.id);
    const seat = { id: person, name: '민지', roles: ['planner'], manages: false };
    const policies = [{ id: 'tech', label: '기술', when: '언제나', needs: NEEDS }];
    teams.add(project.id, { ...team, policies, members: [...team.members, seat] }, MANAGER);
  }
  return person;
}

describe('조직', () => {
  it('누구나 만들고, 이름이 같은 워크스페이스와 함께 관리해요', () => {
    accountRepository.add({ id: 'jimin', name: '지민' });
    const made = as('jimin', () => organizations.create({ name: ' 작업실 ' }));
    expect(directory.find('jimin')).toMatchObject({
      organizations: [
        {
          id: made.id,
          title: '작업실',
          manages: true,
          workspaces: [{ id: made.workspace, title: '작업실', guest: false, showsProjects: true }],
        },
      ],
    });
    as('jimin', () => {
      expect(membership.find(made.workspace).locked).toBeUndefined();
      expect(organizations.find(made.id).people).toMatchObject([{ id: 'jimin', manages: true }]);
      expect(() => organizations.create({ name: ' ' })).toThrow('Bad Request');
    });
  });

  it('보관한 프로젝트의 손님까지 모두, 저마다 어디에 있는지와 함께 보여 줘요', () => {
    const minji = planner();
    directory.archive(cafe.id, MANAGER);
    const { me, people } = organizations.find(id);
    expect(me).toBe(MANAGER);
    const [owner, person] = people;
    expect(owner).toMatchObject({
      id: MANAGER,
      workspaces: [
        { id: shop.workspace, rank: 'manager', projects: ['Shop'] },
        { id: lab, title: '연구소', rank: 'manager', projects: ['Cafe (보관)'] },
      ],
      manages: true,
      kept: '지금 들어올 수 있는 관리자가 하나뿐이에요. 다른 관리자가 들어온 뒤에 바꿔요.',
    });
    expect(person).toMatchObject({
      id: minji,
      name: '민지',
      opened: false,
      manages: false,
      workspaces: [
        { id: shop.workspace, rank: 'member', projects: ['Shop'] },
        { id: lab, rank: 'guest', projects: ['Cafe (보관)'] },
      ],
    });
    expect(person.kept).toBeUndefined();
    expect(organizations.rename(id, { name: ' 새 메이커 ' }).name).toBe('새 메이커');
    expect(directory.find(minji).organizations).toMatchObject([{ title: '새 메이커', manages: false }]);
  });

  it('내보내면 보관한 프로젝트까지 어디에도 없고, 받아 둔 코드는 다시 들어와도 못 쓰고, 규칙은 그대로예요', () => {
    const minji = planner();
    const { code } = organizations.invite(id, minji);
    directory.archive(cafe.id, MANAGER);
    const before = [shop, cafe].map((project) => teams.latest(project.id));
    expect(organizations.remove(id, minji).people.map((person) => person.id)).toEqual([MANAGER]);
    directory.restore(cafe.id, MANAGER);
    expect(directory.find(minji)).toEqual({ organizations: [] });
    expect([shop, cafe].map((project) => teams.latest(project.id))).toEqual(
      before.map((team) => ({ ...team, members: [team.members[0]] })),
    );
    expect(() => organizations.remove(id, minji)).toThrow('이미 내보냈어요.');
    expect(() => organizations.invite(id, minji)).toThrow('이미 내보냈어요.');
    teams.add(shop.id, before[0], MANAGER);
    expect(() => accounts.accept({ code }, MANAGER)).toThrow('쓸 수 없는 초대 코드예요.');
  });

  it('워크스페이스의 관리자여도 조직의 관리자가 아니면 조직의 사람을 보거나 바꾸지 못해요', () => {
    const minji = planner();
    membership.regrade(shop.workspace, minji, { manages: true });
    as(minji, () => {
      for (const call of [
        () => organizations.find(id),
        () => organizations.rename(id, { name: '남의 것' }),
        () => organizations.regrade(id, minji, { manages: true }),
        () => organizations.remove(id, MANAGER),
        () => organizations.invite(id, minji),
      ])
        expect(call).toThrow('조직의 관리자만 할 수 있어요.');
    });
  });

  it('관리자로 올리면 모든 워크스페이스의 관리자가 되고, 내려도 그 자리는 그대로예요', () => {
    const minji = planner();
    open(MANAGER);
    const { people } = organizations.regrade(id, minji, { manages: true });
    expect(people.at(-1)).toMatchObject({
      id: minji,
      manages: true,
      workspaces: [
        { id: shop.workspace, rank: 'manager' },
        { id: lab, rank: 'manager' },
      ],
    });
    as(minji, () => expect(organizations.find(id).me).toBe(minji));
    organizations.regrade(id, minji, { manages: false });
    expect(directory.find(minji).organizations).toMatchObject([{ manages: false }]);
    expect(workspacesOf(minji)).toHaveLength(2);
    membership.regrade(lab, minji, { manages: false });
    expect(() => organizations.regrade(id, 'none', { manages: true })).toThrow('이미 내보냈어요.');
  });

  it('조직의 마지막 관리자는 그만둘 수 없어요', () => {
    const minji = planner();
    open(MANAGER);
    const refused = '지금 들어올 수 있는 관리자가 하나뿐이에요.';
    const leaving = [
      () => organizations.regrade(id, MANAGER, { manages: false }),
      () => organizations.remove(id, MANAGER),
    ];
    for (const leave of leaving) expect(leave).toThrow(refused);
    organizations.regrade(id, minji, { manages: true });
    // 아직 들어오지 않은 사람에게는 조직을 맡기고 나가지 못해요.
    for (const leave of leaving) expect(leave).toThrow(refused);
    expect(organizations.find(id).people.map(({ kept }) => kept !== undefined)).toEqual([true, false]);

    open(minji);
    expect(leaving[0]().people[0]).toMatchObject({ id: MANAGER, manages: false });
    expect(() => organizations.find(id)).toThrow('조직의 관리자만 할 수 있어요.');
    as(minji, () => {
      expect(() => organizations.remove(id, minji)).toThrow(refused);
      organizations.regrade(id, MANAGER, { manages: true });
    });
    expect(leaving[1]().people.map((person) => person.id)).toEqual([minji]);
    expect(() => organizations.find(id)).toThrow('없는 조직이에요.');
    expect(directory.find(MANAGER)).toEqual({ organizations: [] });
  });

  it('이용이 멈춘 관리자만 남기고 나갈 수 없지만, 멈춘 관리자는 내보낼 수 있어요', () => {
    const minji = planner();
    open(MANAGER);
    open(minji);
    organizations.regrade(id, minji, { manages: true });
    admin.suspendPerson(act(minji));
    const refused = '지금 들어올 수 있는 관리자가 하나뿐이에요.';
    expect(() => organizations.regrade(id, MANAGER, { manages: false })).toThrow(refused);
    expect(() => organizations.remove(id, MANAGER)).toThrow(refused);
    expect(organizations.remove(id, minji).people.map((person) => person.id)).toEqual([MANAGER]);
  });
});

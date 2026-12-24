import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { Root } from '../../place.js';
import { AccountService, acting } from '../account/account.service.js';
import { OWNER } from '../account/constants/account.constant.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { Project } from '../directory/entities/directory.entity.js';
import { MembershipService } from '../membership/membership.service.js';
import { OrganizationService } from './organization.service.js';

const NEEDS = [{ role: 'planner', count: 1 }];

let root: string;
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
  root = mkdtempSync(join(tmpdir(), 'pdd-organization-'));
  const database = new SharedDatabase(':memory:');
  const accountRepository = new SqliteAccountRepository(database);
  const repository = new SqliteDirectoryRepository(database);
  teams = new SqliteTeamRepository(database);
  const at = new Root(join(root, 'home'));
  accounts = new AccountService(accountRepository, repository, teams, at);
  const mutes = new SqliteMuteRepository(database);
  directory = new DirectoryService(repository, teams, accountRepository, mutes, at);
  membership = new MembershipService(repository, accountRepository, accounts, directory);
  organizations = new OrganizationService(repository, teams, accountRepository, accounts, directory);
  [shop, cafe] = ['Shop', 'Cafe'].map((name) => {
    mkdirSync(join(root, name, 'product'), { recursive: true });
    writeFileSync(join(root, name, 'product', 'map.json'), '{}');
    return directory.register(join(root, name));
  });
  lab = membership.create({ name: '연구소', organization: '메이커' }).id;
  directory.move(cafe.id, { workspace: lab }, OWNER);
  [{ id }] = repository.organizations();
});
afterEach(() => rmSync(root, { recursive: true }));

/** 첫 워크스페이스의 구성원이고, 두 프로젝트에서 기획을 맡은 사람이에요. */
function planner(): string {
  const { id: person } = membership.add(shop.workspace, { name: '민지' });
  for (const project of [shop, cafe]) {
    const team = teams.latest(project.id);
    const seat = { id: person, name: '민지', roles: ['planner'], manages: false };
    const policies = [{ id: 'tech', label: '기술', when: '언제나', needs: NEEDS }];
    teams.add(project.id, { ...team, policies, members: [...team.members, seat] }, OWNER);
  }
  return person;
}

describe('조직', () => {
  it('보관한 프로젝트의 손님까지 모두, 저마다 어디에 있는지와 함께 보여 줘요', () => {
    const minji = planner();
    directory.archive(cafe.id, OWNER);
    const { me, people } = organizations.find(id);
    expect(me).toBe(OWNER);
    const [owner, person] = people;
    expect(owner).toMatchObject({
      id: OWNER,
      workspaces: [
        { id: shop.workspace, rank: 'manager', projects: ['Shop'] },
        { id: lab, title: '연구소', rank: 'manager', projects: ['Cafe (보관)'] },
      ],
      kept: '서버를 띄운 사람은 내보낼 수 없어요.',
    });
    expect(person).toMatchObject({
      id: minji,
      name: '민지',
      opened: false,
      workspaces: [
        { id: shop.workspace, rank: 'member', projects: ['Shop'] },
        { id: lab, rank: 'guest', projects: ['Cafe (보관)'] },
      ],
    });
    expect(person.kept).toBeUndefined();
    expect(organizations.rename(id, { name: ' 새 메이커 ' }).name).toBe('새 메이커');
    expect(directory.find(minji).organization).toEqual({ title: '새 메이커' });
  });

  it('내보내면 보관한 프로젝트까지 어디에도 없고, 받아 둔 코드는 다시 들어와도 못 쓰고, 규칙은 그대로예요', async () => {
    const minji = planner();
    const { code } = organizations.invite(id, minji);
    directory.archive(cafe.id, OWNER);
    const before = [shop, cafe].map((project) => teams.latest(project.id));
    expect(organizations.remove(id, minji).people.map((person) => person.id)).toEqual([OWNER]);
    directory.restore(cafe.id, OWNER);
    expect(directory.find(minji)).toEqual({ workspaces: [] });
    expect([shop, cafe].map((project) => teams.latest(project.id))).toEqual(
      before.map((team) => ({ ...team, members: [team.members[0]] })),
    );
    expect(() => organizations.remove(id, minji)).toThrow('이미 내보냈어요.');
    expect(() => organizations.invite(id, minji)).toThrow('이미 내보냈어요.');
    expect(() => organizations.remove(id, OWNER)).toThrow('서버를 띄운 사람은 내보낼 수 없어요.');

    teams.add(shop.id, before[0], OWNER);
    const form = { name: '민지', email: 'minji@example.com', password: 'correct horse', invite: code };
    await expect(accounts.open(form, '192.168.0.7', false)).rejects.toThrow('쓸 수 없는 초대 코드예요.');
  });

  it('서버를 띄운 사람이 아니면 워크스페이스의 관리자여도 없는 조직과 똑같이 답해요', () => {
    const minji = planner();
    membership.regrade(shop.workspace, minji, { manages: true });
    acting.run({ member: minji }, () => {
      const calls = [
        (at: string) => organizations.find(at),
        (at: string) => organizations.rename(at, {}),
        (at: string) => organizations.remove(at, minji),
        (at: string) => organizations.invite(at, minji),
      ];
      for (const call of calls)
        for (const at of [id, 'none']) expect(() => call(at)).toThrow('없는 조직이에요.');
    });
  });
});

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { founded, MANAGER, settingsIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { AccountService, acting } from '../account/account.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { Project } from '../directory/entities/directory.entity.js';
import type { WorkspaceResponse } from '../directory/interfaces/directory-response.interface.js';
import { MembershipService } from './membership.service.js';

let root: string;
let repository: SqliteDirectoryRepository;
let directory: DirectoryService;
let teams: SqliteTeamRepository;
let membership: MembershipService;
let shop: Project;
let cafe: Project;
let id: string;
let organization: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-membership-'));
  const database = new SharedDatabase(':memory:');
  const accounts = new SqliteAccountRepository(database);
  repository = new SqliteDirectoryRepository(database);
  teams = new SqliteTeamRepository(database);
  const mutes = new SqliteMuteRepository(database);
  directory = new DirectoryService(repository, teams, accounts, mutes, settingsIn(root));
  const accountService = new AccountService(accounts, repository, teams);
  membership = new MembershipService(repository, accounts, accountService, directory);
  ({ id, organization } = founded(database));
  [shop, cafe] = ['Shop', 'Cafe'].map((name) => {
    mkdirSync(join(root, name, 'product'), { recursive: true });
    writeFileSync(join(root, name, 'product', 'map.json'), '{}');
    return directory.register(join(root, name), id, MANAGER);
  });
});
afterEach(() => rmSync(root, { recursive: true }));

const as = <Result>(member: string, work: () => Result): Result => acting.run({ member }, work);

const workspacesOf = (person: string): WorkspaceResponse[] =>
  directory.find(person).organizations.flatMap(({ workspaces }) => workspaces);

const added = (name: string): string => membership.add(id, { name }).id;

/** 프로젝트에만 초대한 사람이에요. */
function guest(person: string, project: Project): void {
  const team = teams.latest(project.id);
  const seat = { id: person, name: person, roles: [], manages: false };
  teams.add(project.id, { ...team, members: [...team.members, seat] }, MANAGER);
}

const ranks = (): [string, string, string[]][] =>
  membership.find(id).people.map(({ id: person, rank, projects }) => [person, rank, projects]);

describe('워크스페이스', () => {
  it('관리자에게는 손님과 모든 프로젝트를, 구성원에게는 있는 줄 아는 것만 보여 줘요', () => {
    const minji = added('민지');
    guest('jimin', cafe);
    expect(ranks()).toEqual([
      [MANAGER, 'manager', ['Shop', 'Cafe']],
      [minji, 'member', []],
      ['jimin', 'guest', ['Cafe']],
    ]);
    as(minji, () => {
      expect(ranks()).toEqual([
        [MANAGER, 'manager', []],
        [minji, 'member', []],
      ]);
      expect(membership.find(id)).toMatchObject({ me: minji, projects: [], locked: expect.any(String) });
    });
    directory.edit(cafe.id, { name: 'Cafe', private: false }, MANAGER);
    as(minji, () => {
      expect(ranks().at(-1)).toEqual(['jimin', 'guest', ['Cafe']]);
      expect(membership.find(id).projects).toMatchObject([{ id: cafe.id, people: 2, enters: 'member' }]);
    });
    as('jimin', () => expect(() => membership.find(id)).toThrow('없는 워크스페이스예요.'));
  });

  it('관리자가 이름을 정하고, 사람을 관리자로 올리고, 손님을 구성원으로 바꿔요', () => {
    const minji = added('민지');
    guest('jimin', cafe);
    as(minji, () => {
      expect(() => membership.rename(id, { name: '앱 팀' })).toThrow('관리자만');
      expect(() => membership.regrade(id, minji, { manages: true })).toThrow('관리자만');
      expect(() => membership.invite(id, minji)).toThrow('관리자만');
    });
    membership.regrade(id, minji, { manages: true });
    as(minji, () => {
      expect(membership.rename(id, { name: ' 앱 팀 ' })).toMatchObject({ name: '앱 팀' });
      expect(membership.regrade(id, 'jimin', { manages: false }).people.at(-1)?.rank).toBe('member');
      expect(() => membership.regrade(id, minji, { manages: false })).toThrow('다른 관리자가 바꿔요');
      expect(() => membership.regrade(id, 'none', { manages: false })).toThrow('이미 내보냈어요.');
      expect(directory.join(shop.id, minji)).toMatchObject({ id: shop.id, locked: undefined });
    });
    expect(membership.find(id).projects[0].managers).toHaveLength(2);
  });

  it('내보내면 이 워크스페이스의 모든 프로젝트에서도 빠지고, 조직의 관리자는 내보내지 못해요', () => {
    const minji = added('민지');
    for (const { id: project, name } of [shop, cafe]) {
      directory.edit(project, { name, private: false }, MANAGER);
      directory.join(project, minji);
    }
    guest('jimin', cafe);
    expect(membership.remove(id, minji).people.map((person) => person.id)).toEqual([MANAGER, 'jimin']);
    expect(membership.remove(id, 'jimin').projects.map(({ people }) => people)).toEqual([1, 1]);
    expect(workspacesOf(minji)).toEqual([]);
    expect(() => membership.remove(id, minji)).toThrow('이미 내보냈어요.');
    const kept = '조직의 관리자예요. 조직 설정에서 먼저 바꿔요.';
    expect(membership.find(id).people[0].kept).toBe(kept);
    expect(() => membership.remove(id, MANAGER)).toThrow(kept);
    expect(() => membership.regrade(id, MANAGER, { manages: false })).toThrow(kept);
  });

  it('내보내면 보관한 프로젝트에서도 빠져서 되살려도 돌아오지 않고, 다른 워크스페이스에는 그대로 있어요', () => {
    const minji = added('민지');
    for (const project of [shop, cafe]) guest(minji, project);
    const { id: lab } = membership.create({ organization, name: '연구소' });
    directory.move(cafe.id, { workspace: lab }, MANAGER);
    directory.archive(shop.id, MANAGER);
    membership.remove(id, minji);
    directory.restore(shop.id, MANAGER);
    expect(teams.latest(shop.id).members).toMatchObject([{ id: MANAGER }]);
    expect(workspacesOf(minji)).toMatchObject([{ id: lab, projects: [{ id: cafe.id }] }]);
  });
});

describe('둘째 워크스페이스', () => {
  it('새 워크스페이스에는 조직의 관리자가 모두 들어가요', () => {
    const [minji, jimin] = [added('민지'), added('지민')];
    for (const person of [minji, jimin]) membership.regrade(id, person, { manages: true });
    repository.keepOrganization({ id: organization, name: '메이커', managers: [MANAGER, jimin] });
    const lab = as(jimin, () => membership.create({ organization, name: ' 연구소 ' }));
    expect(lab).toMatchObject({ name: '연구소', projects: [] });
    expect(lab.people.map(({ id: person, rank }) => [person, rank])).toEqual([
      [MANAGER, 'manager'],
      [jimin, 'manager'],
    ]);
    as(minji, () => {
      expect(() => membership.create({ organization, name: '남의 곳' })).toThrow('조직의 관리자만');
      expect(() => membership.create({ organization: 'none', name: '남의 곳' })).toThrow('없는 조직이에요.');
    });
    expect(() => membership.create({ name: '작업실' })).toThrow('Bad Request');
    expect(workspacesOf(MANAGER).map(({ title }) => title)).toEqual(['앱 팀', '연구소']);
  });

  it('그 사람은 첫 워크스페이스를 모르고, 조직은 이름만 봐요', () => {
    const { id: lab } = membership.create({ organization, name: '연구소' });
    directory.edit(cafe.id, { name: 'Cafe', private: false }, MANAGER);
    const { id: minji } = membership.add(lab, { name: '민지' });
    const { organizations } = directory.find(minji);
    expect(organizations).toMatchObject([
      { id: organization, title: '메이커', manages: false, workspaces: [{ id: lab, title: '연구소' }] },
    ]);
    expect(organizations[0].workspaces).toHaveLength(1);
    as(minji, () => expect(() => membership.find(id)).toThrow('없는 워크스페이스예요.'));
    expect(directory.refusal(cafe.id, minji)?.getStatus()).toBe(404);
  });
});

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
import { MembershipService } from './membership.service.js';

let root: string;
let repository: SqliteDirectoryRepository;
let directory: DirectoryService;
let teams: SqliteTeamRepository;
let membership: MembershipService;
let shop: Project;
let cafe: Project;
let id: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-membership-'));
  const database = new SharedDatabase(':memory:');
  const accounts = new SqliteAccountRepository(database);
  repository = new SqliteDirectoryRepository(database);
  teams = new SqliteTeamRepository(database);
  const at = new Root(join(root, 'home'));
  const mutes = new SqliteMuteRepository(database);
  directory = new DirectoryService(repository, teams, accounts, mutes, at);
  const accountService = new AccountService(accounts, repository, teams, at);
  membership = new MembershipService(repository, accounts, accountService, directory);
  [shop, cafe] = ['Shop', 'Cafe'].map((name) => {
    mkdirSync(join(root, name, 'product'), { recursive: true });
    writeFileSync(join(root, name, 'product', 'map.json'), '{}');
    return directory.register(join(root, name));
  });
  id = shop.workspace;
});
afterEach(() => rmSync(root, { recursive: true }));

const as = <Result>(member: string, work: () => Result): Result => acting.run({ member }, work);

const added = (name: string): string => membership.add(id, { name }).id;

/** 프로젝트에만 초대한 사람이에요. */
function guest(person: string, project: Project): void {
  const team = teams.latest(project.id);
  const seat = { id: person, name: person, roles: [], manages: false };
  teams.add(project.id, { ...team, members: [...team.members, seat] }, OWNER);
}

const ranks = (): [string, string, string[]][] =>
  membership.find(id).people.map(({ id: person, rank, projects }) => [person, rank, projects]);

describe('워크스페이스', () => {
  it('관리자에게는 손님과 모든 프로젝트를, 구성원에게는 있는 줄 아는 것만 보여 줘요', () => {
    const minji = added('민지');
    guest('jimin', cafe);
    expect(ranks()).toEqual([
      [OWNER, 'manager', ['Shop', 'Cafe']],
      [minji, 'member', []],
      ['jimin', 'guest', ['Cafe']],
    ]);
    as(minji, () => {
      expect(ranks()).toEqual([
        [OWNER, 'manager', []],
        [minji, 'member', []],
      ]);
      expect(membership.find(id)).toMatchObject({ me: minji, projects: [], locked: expect.any(String) });
    });
    directory.edit(cafe.id, { name: 'Cafe', private: false }, OWNER);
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
      expect(membership.rename(id, { name: ' 앱 팀 ' })).toMatchObject({ name: '앱 팀', title: '앱 팀' });
      expect(membership.regrade(id, 'jimin', { manages: false }).people.at(-1)?.rank).toBe('member');
      expect(() => membership.regrade(id, minji, { manages: false })).toThrow('다른 관리자가 바꿔요');
      expect(() => membership.regrade(id, 'none', { manages: false })).toThrow('이미 내보냈어요.');
      expect(directory.join(shop.id, minji)).toMatchObject({ id: shop.id, locked: undefined });
    });
    expect(membership.find(id).projects[0].managers).toHaveLength(2);
  });

  it('서버를 띄운 사람이 계정을 만들기 전이어도 다른 관리자가 그 자리의 초대 코드를 만들지 못해요', () => {
    const minji = added('민지');
    membership.regrade(id, minji, { manages: true });
    as(minji, () => {
      expect(membership.find(id).people[0]).toMatchObject({ id: OWNER, blocked: expect.any(String) });
      expect(() => membership.invite(id, OWNER)).toThrow('초대 코드가 필요 없어요');
    });
  });

  it('내보내면 이 워크스페이스의 모든 프로젝트에서도 빠지고, 서버를 띄운 사람은 내보내지 못해요', () => {
    const minji = added('민지');
    for (const { id: project, name } of [shop, cafe]) {
      directory.edit(project, { name, private: false }, OWNER);
      directory.join(project, minji);
    }
    guest('jimin', cafe);
    expect(membership.remove(id, minji).people.map((person) => person.id)).toEqual([OWNER, 'jimin']);
    expect(membership.remove(id, 'jimin').projects.map(({ people }) => people)).toEqual([1, 1]);
    expect(directory.find(minji)).toEqual({ workspaces: [] });
    expect(() => membership.remove(id, minji)).toThrow('이미 내보냈어요.');
    expect(() => membership.remove(id, OWNER)).toThrow('서버를 띄운 사람은 언제나 관리자예요.');
    expect(() => membership.regrade(id, OWNER, { manages: false })).toThrow('언제나 관리자예요.');
  });

  it('내보내면 보관한 프로젝트에서도 빠져서 되살려도 돌아오지 않고, 다른 워크스페이스에는 그대로 있어요', () => {
    const minji = added('민지');
    for (const project of [shop, cafe]) guest(minji, project);
    const { id: lab } = membership.create({ name: '연구소', organization: '메이커' });
    directory.move(cafe.id, { workspace: lab }, OWNER);
    directory.archive(shop.id, OWNER);
    membership.remove(id, minji);
    directory.restore(shop.id, OWNER);
    expect(teams.latest(shop.id).members).toMatchObject([{ id: OWNER }]);
    expect(directory.find(minji).workspaces).toMatchObject([{ id: lab, projects: [{ id: cafe.id }] }]);
  });
});

describe('둘째 워크스페이스', () => {
  it('서버를 띄운 사람이 조직의 이름과 함께 만들어 관리하고, 그다음부터는 조직의 이름을 묻지 않아요', () => {
    expect(directory.find(OWNER)).toMatchObject({ newWorkspace: { asksOrganization: true } });
    expect(directory.find(OWNER).organization).toBeUndefined();
    expect(() => membership.create({ name: '연구소' })).toThrow('조직의 이름도 적어야 해요.');
    expect(() => membership.create({ organization: '메이커' })).toThrow('Bad Request');
    expect(repository.workspaces()).toHaveLength(1);

    const lab = membership.create({ name: ' 연구소 ', organization: ' 메이커 ' });
    expect(lab).toMatchObject({ title: '연구소', projects: [], people: [{ id: OWNER, rank: 'manager' }] });
    expect(lab.locked).toBeUndefined();
    expect(directory.find(OWNER)).toMatchObject({
      organization: { id: repository.organizations()[0].id, title: '메이커' },
      newWorkspace: { asksOrganization: false },
      workspaces: [{ id }, { id: lab.id, title: '연구소', projects: [], browsable: false }],
    });
    membership.create({ name: '작업실', organization: '다른 이름' });
    expect(directory.find(OWNER)).toMatchObject({ organization: { title: '메이커' } });

    const minji = added('민지');
    membership.regrade(id, minji, { manages: true });
    as(minji, () => {
      expect(() => membership.create({ name: '남의 곳' })).toThrow('서버를 띄운 사람만');
    });
    expect(directory.find(minji).newWorkspace).toBeUndefined();
  });

  it('그 사람은 첫 워크스페이스를 모르고, 조직은 이름만 봐요', () => {
    const { id: lab } = membership.create({ name: '연구소', organization: '메이커' });
    directory.edit(cafe.id, { name: 'Cafe', private: false }, OWNER);
    const { id: minji } = membership.add(lab, { name: '민지' });
    expect(directory.find(minji)).toMatchObject({
      organization: { title: '메이커' },
      workspaces: [{ id: lab, title: '연구소' }],
    });
    expect(directory.find(minji).workspaces).toHaveLength(1);
    expect(directory.find(minji).organization?.id).toBeUndefined();
    as(minji, () => expect(() => membership.find(id)).toThrow('없는 워크스페이스예요.'));
    expect(directory.refusal(cafe.id, minji)?.getStatus()).toBe(404);
    expect(directory.find('stranger').organization).toBeUndefined();
  });
});

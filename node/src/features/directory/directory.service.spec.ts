import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BadRequestException } from '@nestjs/common';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { Root } from '../../place.js';
import { OWNER } from '../account/constants/account.constant.js';
import { DirectoryService } from './directory.service.js';
import type { OldTeam, Project } from './entities/directory.entity.js';

const ROLES = [{ id: 'planner', label: '기획' }];
const NEEDS = [{ role: 'planner', count: 1 }];
const OLD: OldTeam['team'] = {
  roles: ROLES,
  members: [
    { id: OWNER, name: '민지', email: 'minji@example.com', roles: ['planner'] },
    { id: 'jimin', name: '지민', email: 'jimin@example.com', roles: [] },
  ],
  policies: [{ id: 'tech', label: '기술', when: '언제나', needs: NEEDS }],
  ideaQuorum: 1,
};

let root: string;
let accounts: SqliteAccountRepository;
let teams: SqliteTeamRepository;
let repository: SqliteDirectoryRepository;
let directory: DirectoryService;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-directory-'));
  const database = new SharedDatabase(join(root, 'home', 'pdd.db'));
  accounts = new SqliteAccountRepository(database);
  teams = new SqliteTeamRepository(database);
  repository = new SqliteDirectoryRepository(database);
  directory = new DirectoryService(repository, teams, accounts, new Root(join(root, 'home')));
});
afterEach(() => rmSync(root, { recursive: true }));

function folder(...path: string[]): string {
  const at = join(root, 'apps', ...path);
  mkdirSync(join(at, 'product'), { recursive: true });
  writeFileSync(join(at, 'product', 'map.json'), '{}');
  return at;
}

/** 서버가 프로젝트마다 따로 뜨던 때에 쓴 데이터예요. */
function old(name: string, team: object, passwords: Record<string, string>): void {
  mkdirSync(join(root, 'home', name), { recursive: true });
  const file = new DatabaseSync(join(root, 'home', name, 'pdd.db'));
  file.exec('CREATE TABLE team (id INTEGER PRIMARY KEY, created_at REAL, author TEXT, body TEXT)');
  file.exec('CREATE TABLE account (member TEXT PRIMARY KEY, password TEXT)');
  const add = file.prepare("INSERT INTO team (created_at, author, body) VALUES (1, 'owner', ?)");
  add.run('{}');
  add.run(JSON.stringify(team));
  for (const [member, password] of Object.entries(passwords))
    file.prepare('INSERT INTO account (member, password) VALUES (?, ?)').run(member, password);
  file.close();
}

describe('프로젝트를 맡기', () => {
  it('처음 맡으면 서버를 띄운 사람이 혼자 들고, 같은 폴더는 한 번만 맡아요', () => {
    const project = directory.register(folder('Shop'));
    expect(project).toMatchObject({ name: 'Shop', dataName: 'Shop', private: true });
    expect(directory.register(folder('Shop'))).toEqual(project);
    expect(directory.projects()).toHaveLength(1);
    expect(teams.latest(project.id).members).toMatchObject([{ id: OWNER, name: userInfo().username }]);
  });

  it('나눠 받은 작업 폴더를 열면 원래 저장소를 맡아요', () => {
    const shop = folder('Shop');
    const worktree = folder('Shop-fix');
    writeFileSync(join(worktree, '.git'), `gitdir: ${join(shop, '.git', 'worktrees', 'Shop-fix')}\n`);
    expect(directory.register(worktree).folder).toBe(realpathSync(shop));
    expect(directory.projects()).toHaveLength(1);
  });

  it('PDD로 만드는 앱의 폴더가 아니면 맡지 않아요', () => {
    mkdirSync(join(root, 'photos'));
    const at = realpathSync(join(root, 'photos'));
    expect(() => directory.add({ folder: at })).toThrow(`product/map.json이 없어요: ${at}`);
    expect(() => directory.add({ folder: join(at, 'none') })).toThrow('없는 폴더예요');
    expect(() => directory.add({})).toThrow(BadRequestException);
    expect(directory.projects()).toEqual([]);
  });

  it('이름이 같은 다른 폴더는 데이터를 나눠 두고, 옮긴 폴더는 쓰던 데이터를 그대로 써요', () => {
    const first = directory.register(folder('a', 'Shop'));
    const second = directory.register(folder('b', 'shop'));
    expect(second.dataName).toBe(second.id);
    renameSync(join(root, 'apps', 'a'), join(root, 'apps', 'c'));
    const moved = directory.register(folder('c', 'Shop'));
    expect(moved).toMatchObject({ id: first.id, dataName: first.dataName });
    expect(directory.place(first.id)?.folder).toBe(moved.folder);
  });

  it('프로젝트마다 따로 뜨던 때의 팀과 비밀번호를 이어받아요', () => {
    old('Shop', OLD, { owner: 'salt.minji', jimin: 'salt.jimin' });
    const { id } = directory.register(folder('Shop'));
    const [minji, jimin] = OLD.members;
    const members = [
      { ...minji, manages: true },
      { ...jimin, manages: false },
    ];
    expect(teams.latest(id)).toEqual({ ...OLD, members });
    expect(accounts.personWith('JIMIN@example.com')).toMatchObject({ id: 'jimin', name: '지민' });
    expect(accounts.password('jimin')).toBe('salt.jimin');
  });

  it('여러 프로젝트의 사람을 모을 때 이메일이 같으면 먼저 온 계정만 두고, 팀에는 모두 남겨요', () => {
    old('Shop', OLD, { owner: 'salt.shop' });
    old(
      'Cafe',
      { ...OLD, members: [OLD.members[0], { ...OLD.members[1], id: 'other', email: 'MINJI@example.com' }] },
      {
        owner: 'salt.cafe',
        other: 'salt.other',
      },
    );
    directory.register(folder('Shop'));
    const { id } = directory.register(folder('Cafe'));
    expect(accounts.password(OWNER)).toBe('salt.shop');
    expect(accounts.password('other')).toBeUndefined();
    expect(teams.latest(id).members.map((member) => member.id)).toEqual([OWNER, 'other']);
  });

  it('팀이나 계정을 두지 않던 때의 데이터여도 맡아요', () => {
    mkdirSync(join(root, 'home', 'Shop'), { recursive: true });
    const file = new DatabaseSync(join(root, 'home', 'Shop', 'pdd.db'));
    file.exec('CREATE TABLE feature_request (id TEXT)');
    file.close();
    const { id } = directory.register(folder('Shop'));
    expect(teams.latest(id).members).toHaveLength(1);
  });

  it('옮기다가 실패하면 하나도 남기지 않고, 다시 맡으면 처음부터 옮겨요', () => {
    old('Shop', OLD, { jimin: 'salt.jimin' });
    const broken = vi.spyOn(accounts, 'setPassword').mockImplementationOnce(() => {
      throw new Error('끊겼어요');
    });
    expect(() => directory.register(folder('Shop'))).toThrow('끊겼어요');
    expect(accounts.person(OWNER)).toBeUndefined();
    broken.mockRestore();
    directory.register(folder('Shop'));
    expect(accounts.password('jimin')).toBe('salt.jimin');
  });
});

describe('내가 들어간 곳', () => {
  it('프로젝트가 하나면 바로 열고, 이름을 정하기 전인 워크스페이스는 누구의 것인지로 불러요', () => {
    old('Shop', OLD, {});
    const shop = directory.register(folder('Shop'));
    const title = '민지의 워크스페이스';
    const only = { workspaces: [{ id: shop.workspace, title }], only: shop.id };
    expect(directory.find(OWNER)).toMatchObject(only);

    const cafe = directory.register(folder('Cafe'));
    expect(directory.find('jimin')).toMatchObject(only);
    expect(directory.find(OWNER)).toEqual({
      workspaces: [
        {
          id: shop.workspace,
          title,
          projects: [
            { id: shop.id, name: 'Shop', private: true },
            { id: cafe.id, name: 'Cafe', private: true },
          ],
          open: 0,
          guest: false,
        },
      ],
    });
    expect(directory.find('stranger')).toEqual({ workspaces: [] });
  });

  it('폴더가 없어진 프로젝트는 왜 일할 수 없는지 알려요', () => {
    directory.register(folder('Shop'));
    rmSync(join(root, 'apps', 'Shop'), { recursive: true });
    const [{ projects }] = directory.find(OWNER).workspaces;
    expect(projects).toMatchObject([{ name: 'Shop', problem: expect.stringContaining('폴더가 없어졌어요') }]);
  });
});

describe('프로젝트를 볼 수 있는 사람', () => {
  it('들어가지 않은 프로젝트와 없는 프로젝트를 똑같이 답해요', () => {
    const { id } = directory.register(folder('Shop'));
    expect(directory.refusal(id, OWNER)).toBeUndefined();
    expect(directory.refusal(id, 'jimin')).toEqual(directory.refusal('none', 'jimin'));
    expect(directory.refusal('none', OWNER)?.getStatus()).toBe(404);
    expect(directory.refusal(id, undefined)).toEqual(directory.refusal('none', undefined));
  });

  it('팀에서 빠지면 바로 볼 수 없어요', () => {
    old('Shop', OLD, { jimin: 'salt.jimin' });
    const { id } = directory.register(folder('Shop'));
    expect(directory.refusal(id, 'jimin')).toBeUndefined();
    const team = teams.latest(id);
    teams.add(id, { ...team, members: [team.members[0]] }, OWNER);
    expect(directory.refusal(id, 'jimin')?.getStatus()).toBe(404);
  });
});

describe('열린 프로젝트', () => {
  let shop: Project;
  let cafe: Project;
  /** 워크스페이스의 구성원이고 아직 아무 프로젝트에도 들어가지 않았어요. */
  const minji = { id: 'minji', name: '민지' };
  beforeEach(() => {
    [shop, cafe] = [directory.register(folder('Shop')), directory.register(folder('Cafe'))];
    accounts.add(minji);
    const [workspace] = repository.workspaces();
    repository.keepWorkspace({
      ...workspace,
      members: [...workspace.members, { id: minji.id, manages: false }],
    });
  });

  it('워크스페이스의 구성원이 보고 들어가고, 초대한 사람만 아는 프로젝트는 있는 줄도 몰라요', () => {
    expect(directory.find(minji.id).workspaces).toMatchObject([{ projects: [], open: 0, guest: false }]);
    directory.edit(cafe.id, { name: ' 카페 ', private: false }, OWNER);
    expect(directory.find(minji.id).workspaces).toMatchObject([{ projects: [], open: 1 }]);
    expect(directory.refusal(cafe.id, minji.id)).toMatchObject({
      message: '프로젝트에 들어가야 볼 수 있어요.',
    });

    expect(directory.join(cafe.id, minji.id)).toMatchObject({ name: '카페', locked: expect.any(String) });
    expect(directory.refusal(cafe.id, minji.id)).toBeUndefined();
    expect(teams.latest(cafe.id).members.at(-1)).toEqual({ ...minji, roles: [], manages: false });
    expect(() => directory.join(cafe.id, minji.id)).toThrow('이미 들어가 있는 프로젝트예요.');
    expect(() => directory.edit(cafe.id, { name: 'x', private: true }, minji.id)).toThrow('관리자만');
    for (const id of [shop.id, 'none'])
      expect(() => directory.join(id, minji.id)).toThrow('없는 프로젝트예요.');
  });

  it('관리자가 모두 나간 프로젝트에는 워크스페이스의 관리자가 관리자로 들어가요', () => {
    teams.add(shop.id, { ...teams.latest(shop.id), members: [] }, OWNER);
    expect(directory.find(OWNER)).toMatchObject({ workspaces: [{ projects: [{ id: cafe.id }], open: 1 }] });
    expect(directory.add({ folder: shop.folder })).toMatchObject({ id: shop.id });
    expect(teams.latest(shop.id).members).toMatchObject([{ id: OWNER, manages: true }]);
  });

  it('워크스페이스의 관리자가 관리자에서 내려온 프로젝트도 다시 관리자로 들어갈 수 있게 세요', () => {
    const { members, ...team } = teams.latest(shop.id);
    teams.add(shop.id, { ...team, members: [{ ...members[0], manages: false }] }, OWNER);
    const projects = [{ id: shop.id }, { id: cafe.id }];
    expect(directory.find(OWNER).workspaces).toMatchObject([{ projects, open: 1 }]);
    directory.join(shop.id, OWNER);
    expect(teams.latest(shop.id).members).toEqual(members);
    expect(directory.find(OWNER).workspaces).toMatchObject([{ projects, open: 0 }]);
  });
});

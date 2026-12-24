import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { Root } from '../../place.js';
import { OWNER } from '../team/constants/team.constant.js';
import type { Team } from '../team/entities/team.entity.js';
import { DirectoryService } from './directory.service.js';

const ROLES = [{ id: 'planner', label: '기획' }];
const NEEDS = [{ role: 'planner', count: 1 }];
const OLD: Team = {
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
let directory: DirectoryService;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-directory-'));
  const database = new SharedDatabase(join(root, 'home', 'pdd.db'));
  accounts = new SqliteAccountRepository(database);
  teams = new SqliteTeamRepository(database);
  const repository = new SqliteDirectoryRepository(database, join(root, 'home'));
  directory = new DirectoryService(repository, teams, accounts, new Root(join(root, 'home')));
});
afterEach(() => rmSync(root, { recursive: true }));

function folder(...path: string[]): string {
  const at = join(root, 'apps', ...path);
  mkdirSync(at, { recursive: true });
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
    const place = directory.register(folder('Shop'));
    expect(basename(place.data)).toBe('Shop');
    expect(directory.register(folder('Shop'))).toEqual(place);
    expect(directory.find(OWNER).projects).toEqual([{ id: place.id, name: 'Shop' }]);
    expect(teams.latest(place.id).members).toMatchObject([{ id: OWNER, name: userInfo().username }]);
  });

  it('이름이 같은 다른 폴더는 데이터를 나눠 두고, 옮긴 폴더는 쓰던 데이터를 그대로 써요', () => {
    const first = directory.register(folder('a', 'Shop'));
    const second = directory.register(folder('b', 'shop'));
    expect(basename(second.data)).toBe(second.id);
    renameSync(join(root, 'apps', 'a'), join(root, 'apps', 'c'));
    const moved = directory.register(folder('c', 'Shop'));
    expect(moved).toMatchObject({ id: first.id, data: first.data });
    expect(directory.place(first.id)).toEqual(moved);
  });

  it('프로젝트마다 따로 뜨던 때의 팀과 비밀번호를 이어받아요', () => {
    old('Shop', OLD, { owner: 'salt.minji', jimin: 'salt.jimin' });
    const { id } = directory.register(folder('Shop'));
    expect(teams.latest(id)).toEqual(OLD);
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

  it('역할이 PRD를 확정하던 때의 팀은 그 역할이 처음 정해 둔 결정을 맡아요', () => {
    const { ideaQuorum: _ideaQuorum, ...team } = OLD;
    old('Shop', { ...team, policies: [{ kind: 'prd', needs: NEEDS }] }, {});
    const { id } = directory.register(folder('Shop'));
    expect(teams.latest(id)).toMatchObject({
      ideaQuorum: 1,
      policies: [
        { id: 'business', needs: NEEDS },
        { id: 'tech', needs: NEEDS },
      ],
    });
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

describe('프로젝트를 볼 수 있는 사람', () => {
  it('들어가지 않은 프로젝트와 없는 프로젝트를 똑같이 답해요', () => {
    const { id } = directory.register(folder('Shop'));
    expect(directory.refusal(id, OWNER)).toBeUndefined();
    expect(directory.refusal(id, 'jimin')).toEqual(directory.refusal('none', 'jimin'));
    expect(directory.refusal('none', OWNER)?.getStatus()).toBe(404);
    expect(directory.refusal(id, undefined)).toEqual(directory.refusal('none', undefined));
    expect(directory.find('jimin').projects).toEqual([]);
  });

  it('팀에서 빠지면 바로 볼 수 없어요', () => {
    old('Shop', OLD, { jimin: 'salt.jimin' });
    const { id } = directory.register(folder('Shop'));
    expect(directory.refusal(id, 'jimin')).toBeUndefined();
    teams.add(id, { ...OLD, members: [OLD.members[0]] }, OWNER);
    expect(directory.refusal(id, 'jimin')?.getStatus()).toBe(404);
  });
});

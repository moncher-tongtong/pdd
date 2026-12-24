import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { settingsIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { OWNER } from '../account/constants/account.constant.js';
import { DirectoryService } from './directory.service.js';
import type { Project } from './entities/directory.entity.js';

let root: string;
let accounts: SqliteAccountRepository;
let teams: SqliteTeamRepository;
let mutes: SqliteMuteRepository;
let repository: SqliteDirectoryRepository;
let directory: DirectoryService;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-directory-'));
  const database = new SharedDatabase(join(root, 'home', 'pdd.db'));
  accounts = new SqliteAccountRepository(database);
  teams = new SqliteTeamRepository(database);
  mutes = new SqliteMuteRepository(database);
  repository = new SqliteDirectoryRepository(database);
  directory = new DirectoryService(repository, teams, accounts, mutes, settingsIn(join(root, 'home')));
});
afterEach(() => rmSync(root, { recursive: true }));

function folder(...path: string[]): string {
  const at = join(root, 'apps', ...path);
  mkdirSync(join(at, 'product'), { recursive: true });
  writeFileSync(join(at, 'product', 'map.json'), '{}');
  return at;
}

/** 이 프로젝트에만 초대받은, 관리자가 아닌 사람이에요. */
function invite(project: Project): void {
  const team = teams.latest(project.id);
  const jimin = { id: 'jimin', name: '지민', roles: [], manages: false };
  teams.add(project.id, { ...team, members: [...team.members, jimin] }, OWNER);
}

describe('프로젝트를 맡기', () => {
  it('처음 맡으면 서버를 띄운 사람이 혼자 들고, 같은 폴더는 한 번만 맡아요', () => {
    const project = directory.register(folder('Shop'));
    expect(project).toMatchObject({ name: 'Shop', dataName: 'Shop', private: true });
    expect(directory.register(folder('Shop'))).toEqual(project);
    expect(directory.projects()).toHaveLength(1);
    expect(teams.latest(project.id).members).toMatchObject([{ id: OWNER, name: userInfo().username }]);
  });

  it('맡은 것이 없을 때 로그인한 사람이 있으면 그 사람의 것으로 맡아요', () => {
    accounts.keep({ id: OWNER, name: '민지', login: 'minji' }, 1);
    const { id } = directory.register(folder('Shop'));
    expect(teams.latest(id).members).toMatchObject([{ id: OWNER, name: '민지', manages: true }]);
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
    expect(() => directory.register(at)).toThrow(`product/map.json이 없어요: ${at}`);
    expect(() => directory.register(join(at, 'none'))).toThrow('없는 폴더예요');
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

  it('맡다가 실패하면 하나도 남기지 않아요', () => {
    vi.spyOn(teams, 'add').mockImplementationOnce(() => {
      throw new Error('끊겼어요');
    });
    expect(() => directory.register(folder('Shop'))).toThrow('끊겼어요');
    expect([accounts.person(OWNER), repository.workspaces(), directory.projects()]).toEqual([
      undefined,
      [],
      [],
    ]);
  });
});

describe('내가 들어간 곳', () => {
  it('프로젝트가 하나면 바로 열고, 이름을 정하기 전인 워크스페이스는 누구의 것인지로 불러요', () => {
    const shop = directory.register(folder('Shop'));
    accounts.rename(OWNER, '민지');
    invite(shop);
    const title = '민지의 워크스페이스';
    const only = { workspaces: [{ id: shop.workspace, title }], only: shop.id };
    expect(directory.find(OWNER)).toMatchObject(only);

    const cafe = directory.register(folder('Cafe'));
    expect(directory.find('jimin')).toMatchObject(only);
    const settled = { private: true, archivable: true, destinations: [], muted: false };
    expect(directory.find(OWNER)).toEqual({
      newWorkspace: { asksOrganization: true },
      workspaces: [
        {
          id: shop.workspace,
          title,
          showsProjects: true,
          projects: [
            { id: shop.id, name: 'Shop', ...settled },
            { id: cafe.id, name: 'Cafe', ...settled },
          ],
          browsable: false,
          archived: [],
          guest: false,
        },
      ],
    });
    expect(directory.find('stranger')).toEqual({ workspaces: [] });
  });

  it('프로젝트가 하나여도 갈 수 있는 워크스페이스가 더 있으면 고르게 해요', () => {
    const shop = directory.register(folder('Shop'));
    expect(directory.find(OWNER)).toMatchObject({ workspaces: [{ showsProjects: false }], only: shop.id });
    founded('lab', '연구소');
    const { workspaces, only } = directory.find(OWNER);
    expect([only, workspaces[0].showsProjects]).toEqual([undefined, true]);
  });

  it('갈 수 있거나 되살릴 프로젝트가 더 있거나 이름을 정한 워크스페이스에서 프로젝트를 오가게 해요', () => {
    const shop = directory.register(folder('Shop'));
    invite(shop);
    const shows = (person: string) => directory.find(person).workspaces.map((each) => each.showsProjects);
    expect(shows(OWNER)).toEqual([false]);
    const cafe = directory.register(folder('Cafe'));
    expect([shows(OWNER), shows('jimin')]).toEqual([[true], [false]]);
    directory.archive(cafe.id, OWNER);
    expect([shows(OWNER), shows('jimin')]).toEqual([[true], [false]]);
    const workspace = repository.workspaces().find(({ id }) => id === shop.workspace)!;
    repository.keepWorkspace({ ...workspace, name: '앱 팀' });
    expect(shows('jimin')).toEqual([true]);
  });

  it('알림을 껐는지는 프로젝트마다 나에게만 알려요', () => {
    const shop = directory.register(folder('Shop'));
    invite(shop);
    directory.register(folder('Cafe'));
    const muted = (person: string) =>
      directory.find(person).workspaces.flatMap(({ projects }) => projects.map((each) => each.muted));
    mutes.add(shop.id, OWNER);
    expect([muted(OWNER), muted('jimin')]).toEqual([[true, false], [false]]);
    mutes.remove(shop.id, OWNER);
    expect(muted(OWNER)).toEqual([false, false]);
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
    const shop = directory.register(folder('Shop'));
    const { id } = shop;
    invite(shop);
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
    expect(directory.find(minji.id).workspaces).toMatchObject([
      { projects: [], browsable: false, guest: false },
    ]);
    directory.edit(cafe.id, { name: ' 카페 ', private: false }, OWNER);
    expect(directory.find(minji.id).workspaces).toMatchObject([{ projects: [], browsable: true }]);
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
    expect(directory.find(OWNER)).toMatchObject({
      workspaces: [{ projects: [{ id: cafe.id }], browsable: true }],
    });
    expect(directory.join(shop.id, OWNER)).toMatchObject({ id: shop.id });
    expect(teams.latest(shop.id).members).toMatchObject([{ id: OWNER, manages: true }]);
  });

  it('워크스페이스의 관리자가 관리자에서 내려온 프로젝트도 둘러보고 다시 관리자로 들어가요', () => {
    const { members, ...team } = teams.latest(shop.id);
    teams.add(shop.id, { ...team, members: [{ ...members[0], manages: false }] }, OWNER);
    const projects = [{ id: shop.id }, { id: cafe.id }];
    expect(directory.find(OWNER).workspaces).toMatchObject([{ projects, browsable: true }]);
    directory.join(shop.id, OWNER);
    expect(teams.latest(shop.id).members).toEqual(members);
    expect(directory.find(OWNER).workspaces).toMatchObject([{ projects, browsable: false }]);
  });
});

/** 서버를 띄운 사람이 관리하고 `people`이 구성원인, 아무 프로젝트도 없는 워크스페이스예요. */
function founded(id: string, name: string, ...people: string[]): string {
  const [{ organization }] = repository.workspaces();
  const members = [OWNER, ...people].map((person) => ({ id: person, manages: person === OWNER }));
  repository.keepWorkspace({ id, organization, name, members });
  return id;
}

describe('보관한 프로젝트', () => {
  let shop: Project;
  let cafe: Project;
  beforeEach(() => {
    [shop, cafe] = [directory.register(folder('Shop')), directory.register(folder('Cafe'))];
    invite(shop);
    const { members, ...team } = teams.latest(shop.id);
    const harin = { id: 'harin', name: '하린', roles: [], manages: true };
    accounts.add({ id: harin.id, name: harin.name });
    teams.add(shop.id, { ...team, members: [...members, harin] }, OWNER);
  });

  it('어디에서도 보이지 않고, 되살릴 수 있는 사람에게만 목록으로 알리고, 되살리면 그대로예요', () => {
    const people = [OWNER, 'jimin', 'harin'];
    const [before, team] = [people.map((person) => directory.find(person)), teams.latest(shop.id)];
    expect(() => directory.archive(shop.id, 'jimin')).toThrow('관리자만');
    directory.archive(shop.id, 'harin');
    expect(directory.projects()).toEqual([cafe]);
    expect(directory.place(shop.id)).toBeUndefined();
    const archived = [{ id: shop.id, name: 'Shop' }];
    expect(directory.find(OWNER)).toMatchObject({
      workspaces: [{ projects: [{ id: cafe.id }], browsable: true, archived }],
      only: cafe.id,
    });
    expect(directory.find('jimin')).toEqual({ workspaces: [] });
    expect(directory.find('harin').workspaces).toMatchObject([
      { projects: [], browsable: true, archived, guest: true },
    ]);

    for (const person of people) {
      const refused = directory.refusal(shop.id, person);
      expect([refused?.getStatus(), refused?.message]).toEqual([
        409,
        expect.stringContaining('보관한 프로젝트예요.'),
      ]);
    }
    expect(directory.refusal(shop.id, 'stranger')).toEqual(directory.refusal('none', 'stranger'));
    expect(directory.refusal(shop.id, undefined)).toEqual(directory.refusal('none', undefined));

    expect(() => directory.restore(shop.id, 'jimin')).toThrow('관리자만');
    expect(() => directory.restore(shop.id, 'stranger')).toThrow('없는 프로젝트예요.');
    expect(directory.restore(shop.id, 'harin')).toMatchObject({ id: shop.id, archivable: true });
    expect(people.map((person) => directory.find(person))).toEqual(before);
    expect(teams.latest(shop.id)).toEqual(team);
  });

  it('폴더를 다시 맡기면 새로 만들지 않고 거절하고, 이름만 같은 다른 폴더는 새 프로젝트예요', () => {
    directory.archive(shop.id, OWNER);
    expect(() => directory.register(shop.folder)).toThrow('보관한 프로젝트예요.');
    rmSync(shop.folder, { recursive: true });
    const other = directory.register(folder('other', 'Shop'));
    expect(other.id).not.toBe(shop.id);
    expect(other.dataName).toBe(other.id);
    expect(directory.restore(shop.id, OWNER)).toMatchObject({ problem: expect.any(String) });
  });
});

describe('다른 워크스페이스로 옮긴 프로젝트', () => {
  it('두 곳을 모두 관리하는 사람만 옮기고, 옮긴 곳에 없는 사람은 손님으로 그대로 봐요', () => {
    const shop = directory.register(folder('Shop'));
    invite(shop);
    const cafe = directory.register(folder('Cafe'));
    directory.edit(shop.id, { name: 'Shop', private: false }, OWNER);
    const [first] = repository.workspaces();
    accounts.add({ id: 'minji', name: '민지' });
    accounts.add({ id: 'harin', name: '하린' });
    const members = ['jimin', 'minji'].map((id) => ({ id, manages: id === 'jimin' }));
    repository.keepWorkspace({ ...first, members: [...first.members, ...members] });
    const lab = founded('lab', '연구소', 'harin');

    const destinations = [{ id: lab, title: '연구소' }];
    expect(directory.find(OWNER).workspaces[0].projects).toMatchObject([{ destinations }, { destinations }]);
    expect(directory.find('jimin').workspaces[0].projects).toMatchObject([{ destinations: [] }]);
    const refused = '두 곳을 모두 관리하는 사람만 다른 워크스페이스로 옮길 수 있어요.';
    for (const workspace of [lab, 'none'])
      expect(() => directory.move(shop.id, { workspace }, 'jimin')).toThrow(refused);
    expect(() => directory.move(shop.id, { workspace: first.id }, OWNER)).toThrow(refused);
    expect(directory.find('minji').workspaces).toMatchObject([{ id: first.id, browsable: true }]);
    expect(directory.find('harin').workspaces).toMatchObject([{ id: lab, browsable: false }]);

    expect(directory.move(shop.id, { workspace: lab }, OWNER)).toMatchObject({
      id: shop.id,
      destinations: [{ id: first.id }],
    });
    expect(directory.find(OWNER).workspaces).toMatchObject([
      { id: first.id, projects: [{ id: cafe.id }] },
      { id: lab, projects: [{ id: shop.id }] },
    ]);
    expect(directory.find('jimin').workspaces).toMatchObject([
      { id: first.id, projects: [], guest: false },
      { id: lab, projects: [{ id: shop.id, archivable: false }], guest: true },
    ]);
    expect(directory.find('minji').workspaces).toMatchObject([
      { id: first.id, projects: [], browsable: false },
    ]);
    expect(directory.refusal(shop.id, 'minji')?.getStatus()).toBe(404);
    expect(directory.find('harin').workspaces).toMatchObject([{ id: lab, projects: [], browsable: true }]);
  });
});

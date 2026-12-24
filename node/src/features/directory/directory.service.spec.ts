import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { founded, MANAGER, settingsIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import { DirectoryService } from './directory.service.js';
import type { Project, Workspace } from './entities/directory.entity.js';
import type { WorkspaceResponse } from './interfaces/directory-response.interface.js';

let root: string;
let accounts: SqliteAccountRepository;
let teams: SqliteTeamRepository;
let mutes: SqliteMuteRepository;
let repository: SqliteDirectoryRepository;
let directory: DirectoryService;
let apps: Workspace;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-directory-'));
  const database = new SharedDatabase(join(root, 'home', 'pdd.db'));
  accounts = new SqliteAccountRepository(database);
  teams = new SqliteTeamRepository(database);
  mutes = new SqliteMuteRepository(database);
  repository = new SqliteDirectoryRepository(database);
  directory = new DirectoryService(repository, teams, accounts, mutes, settingsIn(join(root, 'home')));
  apps = founded(database);
});
afterEach(() => rmSync(root, { recursive: true }));

function folder(...path: string[]): string {
  const at = join(root, 'apps', ...path);
  mkdirSync(join(at, 'product'), { recursive: true });
  writeFileSync(join(at, 'product', 'map.json'), '{}');
  return at;
}

const register = (at: string): Project => directory.register(at, apps.id, MANAGER);

const workspacesOf = (person: string): WorkspaceResponse[] =>
  directory.find(person).organizations.flatMap(({ workspaces }) => workspaces);

/** 이 프로젝트에만 초대받은 지민이에요. */
function invite(project: Project, manages = false): void {
  const team = teams.latest(project.id);
  const jimin = { id: 'jimin', name: '지민', roles: [], manages };
  teams.add(project.id, { ...team, members: [...team.members, jimin] }, MANAGER);
}

describe('프로젝트를 맡기', () => {
  it('맡긴 사람이 혼자 들고, 같은 폴더는 다른 워크스페이스로 옮긴 뒤에도 한 번만 맡아요', () => {
    const project = register(folder('Shop'));
    expect(project).toMatchObject({ workspace: apps.id, name: 'Shop', private: true });
    expect(teams.latest(project.id).members).toMatchObject([{ id: MANAGER, manages: true }]);
    directory.move(project.id, { workspace: another('lab', '연구소') }, MANAGER);
    expect(register(folder('Shop')).id).toBe(project.id);
    expect(repository.projectsOf(MANAGER)).toHaveLength(1);
  });

  it('나눠 받은 작업 폴더를 열면 원래 저장소를 맡아요', () => {
    const shop = folder('Shop');
    const worktree = folder('Shop-fix');
    writeFileSync(join(worktree, '.git'), `gitdir: ${join(shop, '.git', 'worktrees', 'Shop-fix')}\n`);
    expect(register(worktree).folder).toBe(realpathSync(shop));
  });

  it('내가 볼 수 없는 프로젝트가 맡은 폴더는 까닭을 알리고 맡지 않아요', () => {
    const shop = folder('Shop');
    register(shop);
    accounts.add({ id: 'harin', name: '하린' });
    repository.addOrganization({ id: 'studio', name: '작업실', managers: ['harin'] });
    const members = [{ id: 'harin', manages: true }];
    repository.addWorkspace({ id: 'design', organization: 'studio', name: '디자인', members });
    expect(() => directory.register(shop, 'design', 'harin')).toThrow(
      `다른 사람의 프로젝트가 이미 맡은 폴더예요: ${realpathSync(shop)}`,
    );
  });

  it('PDD로 만드는 앱의 폴더가 아니면 맡지 않아요', () => {
    mkdirSync(join(root, 'photos'));
    const at = realpathSync(join(root, 'photos'));
    expect(() => register(at)).toThrow(`product/map.json이 없어요: ${at}`);
    expect(() => register(join(at, 'none'))).toThrow('없는 폴더예요');
  });

  it('이름이 같은 다른 폴더는 다른 프로젝트이고, 옮긴 폴더는 쓰던 데이터를 그대로 써요', () => {
    const first = register(folder('a', 'Shop'));
    const { data } = directory.place(first.id)!;
    expect(register(folder('b', 'Shop')).id).not.toBe(first.id);
    renameSync(join(root, 'apps', 'a'), join(root, 'apps', 'c'));
    const moved = register(folder('c', 'Shop'));
    expect(moved.folder).not.toBe(first.folder);
    expect(directory.place(first.id)).toMatchObject({ folder: moved.folder, data });
  });

  it('맡다가 실패하면 하나도 남기지 않아요', () => {
    vi.spyOn(teams, 'add').mockImplementationOnce(() => {
      throw new Error('끊겼어요');
    });
    expect(() => register(folder('Shop'))).toThrow('끊겼어요');
    expect(repository.projectsIn(apps.id)).toEqual([]);
  });
});

describe('내가 들어간 곳', () => {
  it('프로젝트가 하나면 바로 열고, 어디에도 들어가 있지 않으면 비어 있어요', () => {
    const shop = register(folder('Shop'));
    invite(shop);
    for (const [person, manages] of [
      [MANAGER, true],
      ['jimin', false],
    ])
      expect(directory.find(person as string)).toMatchObject({
        organizations: [{ id: 'maker', title: '메이커', manages, workspaces: [{ id: apps.id }] }],
        only: shop.id,
      });

    const cafe = register(folder('Cafe'));
    const settled = { private: true, archivable: true, destinations: [], muted: false };
    expect(directory.find(MANAGER)).toEqual({
      organizations: [
        {
          id: 'maker',
          title: '메이커',
          manages: true,
          workspaces: [
            {
              id: apps.id,
              title: '앱 팀',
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
        },
      ],
    });
    expect(directory.find('jimin').only).toBe(shop.id);
    expect(directory.find('stranger')).toEqual({ organizations: [] });
  });

  it('조직마다 거기서 갈 수 있는 곳만 보여 주고, 다른 조직은 있는지도 알리지 않아요', () => {
    invite(register(folder('Shop')));
    accounts.add({ id: 'harin', name: '하린' });
    repository.addOrganization({ id: 'studio', name: '작업실', managers: ['harin'] });
    const members = [
      { id: 'harin', manages: true },
      { id: 'jimin', manages: false },
    ];
    repository.addWorkspace({ id: 'design', organization: 'studio', name: '디자인', members });
    expect(directory.find('jimin')).toMatchObject({
      organizations: [
        { title: '메이커', workspaces: [{ title: '앱 팀', guest: true }] },
        { title: '작업실', workspaces: [{ title: '디자인', guest: false }] },
      ],
    });
    expect(directory.find('harin').organizations.map(({ title }) => title)).toEqual(['작업실']);
    expect(directory.find(MANAGER).organizations.map(({ title }) => title)).toEqual(['메이커']);
    for (const [person, id] of [
      [MANAGER, 'studio'],
      ['harin', 'maker'],
      ['harin', 'none'],
    ])
      expect(() => directory.managedOrganization(id, person)).toThrow('없는 조직이에요.');
    expect(() => directory.managedOrganization('studio', 'jimin')).toThrow('조직의 관리자만');
  });

  it('내가 있거나 방금까지 있던 조직이 바뀔 때만 알려요', () => {
    const shop = register(folder('Shop'));
    invite(shop);
    accounts.add({ id: 'harin', name: '하린' });
    const told: string[] = [];
    for (const person of ['jimin', 'harin']) directory.changes(person).subscribe(() => told.push(person));
    accounts.rename(MANAGER, '민지');
    expect(told).toEqual(['jimin']);
    const team = teams.latest(shop.id);
    const members = team.members.filter(({ id }) => id !== 'jimin');
    teams.add(shop.id, { ...team, members }, MANAGER);
    expect(told).toEqual(['jimin', 'jimin']);
    accounts.rename(MANAGER, '나');
    expect(told).toEqual(['jimin', 'jimin']);
    repository.addOrganization({ id: 'studio', name: '작업실', managers: ['harin'] });
    expect(told).toEqual(['jimin', 'jimin', 'harin']);
  });

  it('알림을 끄거나 켜면 다른 기기에서도 보게 나에게만 알려요', () => {
    const shop = register(folder('Shop'));
    invite(shop);
    const told: string[] = [];
    for (const person of [MANAGER, 'jimin']) directory.changes(person).subscribe(() => told.push(person));
    // 조직이 바뀌었다고 알리면 그 조직의 열린 프로젝트마다 화면을 다시 받아요.
    repository.changes.subscribe((organization) => told.push(organization));
    mutes.add(shop.id, MANAGER);
    mutes.remove(shop.id, MANAGER);
    expect(told).toEqual([MANAGER, MANAGER]);
  });

  it('프로젝트가 하나여도 갈 수 있는 워크스페이스가 더 있으면 고르게 해요', () => {
    const shop = register(folder('Shop'));
    expect(directory.find(MANAGER).only).toBe(shop.id);
    another('lab', '연구소');
    expect(directory.find(MANAGER).only).toBeUndefined();
  });

  it('프로젝트 하나만 볼 수 있는 손님에게만 워크스페이스를 드러내지 않아요', () => {
    const [shop, cafe] = [register(folder('Shop')), register(folder('Cafe'))];
    invite(shop);
    const shows = (person: string) => workspacesOf(person).map((each) => each.showsProjects);
    expect([shows(MANAGER), shows('jimin')]).toEqual([[true], [false]]);
    invite(cafe, true);
    expect(shows('jimin')).toEqual([true]);
    directory.archive(cafe.id, 'jimin');
    expect([directory.find('jimin').only, shows('jimin')]).toEqual([shop.id, [true]]);
  });

  it('알림을 껐는지는 프로젝트마다 나에게만 알려요', () => {
    const shop = register(folder('Shop'));
    invite(shop);
    register(folder('Cafe'));
    const muted = (person: string) =>
      workspacesOf(person).flatMap(({ projects }) => projects.map((each) => each.muted));
    mutes.add(shop.id, MANAGER);
    expect([muted(MANAGER), muted('jimin')]).toEqual([[true, false], [false]]);
    mutes.remove(shop.id, MANAGER);
    expect(muted(MANAGER)).toEqual([false, false]);
  });

  it('폴더가 없어진 프로젝트는 왜 일할 수 없는지 알려요', () => {
    register(folder('Shop'));
    rmSync(join(root, 'apps', 'Shop'), { recursive: true });
    const [{ projects }] = workspacesOf(MANAGER);
    expect(projects).toMatchObject([{ name: 'Shop', problem: expect.stringContaining('폴더가 없어졌어요') }]);
  });
});

describe('프로젝트를 볼 수 있는 사람', () => {
  it('들어가지 않은 프로젝트와 없는 프로젝트를 똑같이 답해요', () => {
    const { id } = register(folder('Shop'));
    expect(directory.refusal(id, MANAGER)).toBeUndefined();
    expect(directory.refusal(id, 'jimin')).toEqual(directory.refusal('none', 'jimin'));
    expect(directory.refusal('none', MANAGER)?.getStatus()).toBe(404);
    expect(directory.refusal(id, undefined)).toEqual(directory.refusal('none', undefined));
  });

  it('팀에서 빠지면 바로 볼 수 없어요', () => {
    const shop = register(folder('Shop'));
    const { id } = shop;
    invite(shop);
    expect(directory.refusal(id, 'jimin')).toBeUndefined();
    const team = teams.latest(id);
    teams.add(id, { ...team, members: [team.members[0]] }, MANAGER);
    expect(directory.refusal(id, 'jimin')?.getStatus()).toBe(404);
  });
});

describe('열린 프로젝트', () => {
  let shop: Project;
  let cafe: Project;
  /** 워크스페이스의 구성원이고 아직 아무 프로젝트에도 들어가지 않았어요. */
  const minji = { id: 'minji', name: '민지' };
  beforeEach(() => {
    [shop, cafe] = [register(folder('Shop')), register(folder('Cafe'))];
    accounts.add(minji);
    repository.keepWorkspace({ ...apps, members: [...apps.members, { id: minji.id, manages: false }] });
  });

  it('워크스페이스의 구성원이 보고 들어가고, 초대한 사람만 아는 프로젝트는 있는 줄도 몰라요', () => {
    expect(workspacesOf(minji.id)).toMatchObject([{ projects: [], browsable: false, guest: false }]);
    directory.edit(cafe.id, { name: ' 카페 ', private: false }, MANAGER);
    expect(workspacesOf(minji.id)).toMatchObject([{ projects: [], browsable: true }]);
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
    teams.add(shop.id, { ...teams.latest(shop.id), members: [] }, MANAGER);
    expect(workspacesOf(MANAGER)).toMatchObject([{ projects: [{ id: cafe.id }], browsable: true }]);
    expect(directory.join(shop.id, MANAGER)).toMatchObject({ id: shop.id });
    expect(teams.latest(shop.id).members).toMatchObject([{ id: MANAGER, manages: true }]);
  });

  it('워크스페이스의 관리자가 관리자에서 내려온 프로젝트도 둘러보고 다시 관리자로 들어가요', () => {
    const { members, ...team } = teams.latest(shop.id);
    teams.add(shop.id, { ...team, members: [{ ...members[0], manages: false }] }, MANAGER);
    const projects = [{ id: shop.id }, { id: cafe.id }];
    expect(workspacesOf(MANAGER)).toMatchObject([{ projects, browsable: true }]);
    directory.join(shop.id, MANAGER);
    expect(teams.latest(shop.id).members).toEqual(members);
    expect(workspacesOf(MANAGER)).toMatchObject([{ projects, browsable: false }]);
  });
});

/** 같은 조직에서 `people`이 구성원인, 아무 프로젝트도 없는 워크스페이스예요. */
function another(id: string, name: string, ...people: string[]): string {
  const members = [MANAGER, ...people].map((person) => ({ id: person, manages: person === MANAGER }));
  repository.addWorkspace({ id, organization: apps.organization, name, members });
  return id;
}

describe('보관한 프로젝트', () => {
  let shop: Project;
  let cafe: Project;
  beforeEach(() => {
    [shop, cafe] = [register(folder('Shop')), register(folder('Cafe'))];
    invite(shop);
    const { members, ...team } = teams.latest(shop.id);
    const harin = { id: 'harin', name: '하린', roles: [], manages: true };
    accounts.add({ id: harin.id, name: harin.name });
    teams.add(shop.id, { ...team, members: [...members, harin] }, MANAGER);
  });

  it('어디에서도 보이지 않고, 되살릴 수 있는 사람에게만 목록으로 알리고, 되살리면 그대로예요', () => {
    const people = [MANAGER, 'jimin', 'harin'];
    const [before, team] = [people.map((person) => directory.find(person)), teams.latest(shop.id)];
    expect(() => directory.archive(shop.id, 'jimin')).toThrow('관리자만');
    directory.archive(shop.id, 'harin');
    expect(directory.place(shop.id)).toBeUndefined();
    const archived = [{ id: shop.id, name: 'Shop' }];
    expect(workspacesOf(MANAGER)).toMatchObject([{ projects: [{ id: cafe.id }], browsable: true, archived }]);
    expect(directory.find(MANAGER).only).toBe(cafe.id);
    expect(directory.find('jimin')).toEqual({ organizations: [] });
    expect(workspacesOf('harin')).toMatchObject([{ projects: [], browsable: true, archived, guest: true }]);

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
    directory.archive(shop.id, MANAGER);
    expect(() => register(shop.folder)).toThrow('보관한 프로젝트예요.');
    rmSync(shop.folder, { recursive: true });
    const other = register(folder('other', 'Shop'));
    expect(other.id).not.toBe(shop.id);
    expect(directory.restore(shop.id, MANAGER)).toMatchObject({ problem: expect.any(String) });
  });
});

describe('다른 워크스페이스로 옮긴 프로젝트', () => {
  it('두 조직을 모두 관리해도 다른 조직으로는 옮기지 못해요', () => {
    const shop = register(folder('Shop'));
    repository.addOrganization({ id: 'studio', name: '작업실', managers: [MANAGER] });
    const members = [{ id: MANAGER, manages: true }];
    repository.addWorkspace({ id: 'design', organization: 'studio', name: '디자인', members });
    expect(workspacesOf(MANAGER)[0].projects).toMatchObject([{ destinations: [] }]);
    expect(() => directory.move(shop.id, { workspace: 'design' }, MANAGER)).toThrow('두 곳을 모두 관리하는');
  });

  it('두 곳을 모두 관리하는 사람만 옮기고, 옮긴 곳에 없는 사람은 손님으로 그대로 봐요', () => {
    const shop = register(folder('Shop'));
    invite(shop);
    const cafe = register(folder('Cafe'));
    directory.edit(shop.id, { name: 'Shop', private: false }, MANAGER);
    accounts.add({ id: 'minji', name: '민지' });
    accounts.add({ id: 'harin', name: '하린' });
    const members = ['jimin', 'minji'].map((id) => ({ id, manages: id === 'jimin' }));
    repository.keepWorkspace({ ...apps, members: [...apps.members, ...members] });
    const lab = another('lab', '연구소', 'harin');

    const destinations = [{ id: lab, title: '연구소' }];
    expect(workspacesOf(MANAGER)[0].projects).toMatchObject([{ destinations }, { destinations }]);
    expect(workspacesOf('jimin')[0].projects).toMatchObject([{ destinations: [] }]);
    const refused = '두 곳을 모두 관리하는 사람만 다른 워크스페이스로 옮길 수 있어요.';
    for (const workspace of [lab, 'none'])
      expect(() => directory.move(shop.id, { workspace }, 'jimin')).toThrow(refused);
    expect(() => directory.move(shop.id, { workspace: apps.id }, MANAGER)).toThrow(refused);
    expect(workspacesOf('minji')).toMatchObject([{ id: apps.id, browsable: true }]);
    expect(workspacesOf('harin')).toMatchObject([{ id: lab, browsable: false }]);

    expect(directory.move(shop.id, { workspace: lab }, MANAGER)).toMatchObject({
      id: shop.id,
      destinations: [{ id: apps.id }],
    });
    expect(workspacesOf(MANAGER)).toMatchObject([
      { id: apps.id, projects: [{ id: cafe.id }] },
      { id: lab, projects: [{ id: shop.id }] },
    ]);
    expect(workspacesOf('jimin')).toMatchObject([
      { id: apps.id, projects: [], guest: false },
      { id: lab, projects: [{ id: shop.id, archivable: false }], guest: true },
    ]);
    expect(workspacesOf('minji')).toMatchObject([{ id: apps.id, projects: [], browsable: false }]);
    expect(directory.refusal(shop.id, 'minji')?.getStatus()).toBe(404);
    expect(workspacesOf('harin')).toMatchObject([{ id: lab, projects: [], browsable: true }]);
  });
});

import { Subject } from 'rxjs';
import { act, founded, MANAGER, NO_MAC, settingsIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteAccountRepository } from '../../infrastructure/sqlite/sqlite-account.repository.js';
import { SqliteAdminRepository } from '../../infrastructure/sqlite/sqlite-admin.repository.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { SqliteMuteRepository } from '../../infrastructure/sqlite/sqlite-mute.repository.js';
import { SqliteRunnerRepository } from '../../infrastructure/sqlite/sqlite-runner.repository.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import type { LinkedMac } from '../runner/interfaces/mac.interface.js';
import { DirectoryService } from './directory.service.js';
import type { Project, Workspace } from './entities/directory.entity.js';
import type { WorkspaceResponse } from './interfaces/directory-response.interface.js';

/** 관리자가 Nod를 켠 Mac이에요. */
const RUNNER = { person: MANAGER, id: 'mac', name: '작업실 Mac' };

let accounts: SqliteAccountRepository;
let admin: SqliteAdminRepository;
let teams: SqliteTeamRepository;
let mutes: SqliteMuteRepository;
let repository: SqliteDirectoryRepository;
let directory: DirectoryService;
let apps: Workspace;
/** 프로젝트에 이은 Mac이에요. */
let linked: Map<string, LinkedMac>;
let macs: Subject<string>;
beforeEach(() => {
  const database = new SharedDatabase(':memory:');
  accounts = new SqliteAccountRepository(database);
  admin = new SqliteAdminRepository(database);
  teams = new SqliteTeamRepository(database);
  mutes = new SqliteMuteRepository(database);
  repository = new SqliteDirectoryRepository(database);
  linked = new Map();
  macs = new Subject();
  const mac = { ...NO_MAC, changes: macs, linked: (id: string) => linked.get(id) };
  directory = new DirectoryService(repository, teams, accounts, mutes, settingsIn('/data'), mac);
  apps = founded(database);
  accounts.addSession({ hash: 'session', person: MANAGER, expiresAt: Infinity });
  new SqliteRunnerRepository(database).keep(RUNNER, { token: 'token', session: 'session' });
});

function created(name: string, workspace = apps.id): Project {
  return repository.project(directory.create(workspace, name, RUNNER).id)!;
}

const workspacesOf = (person: string): WorkspaceResponse[] =>
  directory.find(person).organizations.flatMap(({ workspaces }) => workspaces);

/** 이 프로젝트에만 초대받은 지민이에요. */
function invite(project: Project, manages = false): void {
  const team = teams.latest(project.id);
  const jimin = { id: 'jimin', name: '지민', roles: [], manages };
  teams.add(project.id, { ...team, members: [...team.members, jimin] }, MANAGER);
}

describe('프로젝트를 만들기', () => {
  it('만든 사람이 혼자 들고, 만든 Mac에 바로 이어져요', () => {
    const project = created('Shop');
    expect(project).toMatchObject({ workspace: apps.id, name: 'Shop', private: true });
    expect(project.runner).toEqual({ person: MANAGER, id: 'mac' });
    expect(teams.latest(project.id).members).toMatchObject([{ id: MANAGER, manages: true }]);
    expect(directory.place(project.id)).toEqual({
      id: project.id,
      organization: 'maker',
      data: `/data/projects/${project.id}`,
    });
  });

  it('그 워크스페이스에서 볼 수 있는 이름과 같은 이름으로는 만들지 않아요', () => {
    created('Shop');
    expect(() => created('Shop')).toThrow('같은 이름의 프로젝트가 이미 있어요.');
    expect(created('Shop', another('lab', '연구소')).workspace).toBe('lab');
  });

  it('구성원이 아닌 워크스페이스에는, 손님이어도 없는 곳과 똑같이 답하고 만들지 않아요', () => {
    invite(created('Shop'));
    const jimin = { ...RUNNER, person: 'jimin' };
    for (const workspace of [apps.id, 'none'])
      expect(() => directory.create(workspace, '새 앱', jimin)).toThrow('워크스페이스를 찾을 수 없어요.');
  });

  it('만들다가 실패하면 하나도 남기지 않아요', () => {
    vi.spyOn(teams, 'add').mockImplementationOnce(() => {
      throw new Error('끊겼어요');
    });
    expect(() => created('Shop')).toThrow('끊겼어요');
    expect(repository.projectsIn(apps.id)).toEqual([]);
  });
});

describe('프로젝트에 이은 Mac', () => {
  it('들어간 사람에게 누구의 어떤 Mac이 켜져 있는지 알려요', () => {
    const shop = created('Shop');
    invite(shop);
    const macOf = (person: string): unknown => workspacesOf(person)[0].projects[0].mac;
    expect(macOf(MANAGER)).toBeUndefined();
    linked.set(shop.id, { ...RUNNER, online: true, problem: '커밋하지 않은 것이 있어요' });
    const told = {
      id: 'mac',
      name: '작업실 Mac',
      owner: '나',
      online: true,
      problem: '커밋하지 않은 것이 있어요',
    };
    expect([macOf(MANAGER), macOf('jimin')]).toEqual([
      { ...told, mine: true },
      { ...told, mine: false },
    ]);
  });

  it('켜지고 꺼지면 그 프로젝트에 들어간 사람에게만 알려요', () => {
    const [shop, cafe] = [created('Shop'), created('Cafe')];
    invite(shop);
    const told: string[] = [];
    for (const person of [MANAGER, 'jimin']) directory.changes(person).subscribe(() => told.push(person));
    macs.next(shop.id);
    macs.next(cafe.id);
    expect(told).toEqual([MANAGER, 'jimin', MANAGER]);
  });

  it('들어가 있는 관리자만 잇거나 끊어요', () => {
    const shop = created('Shop');
    invite(shop);
    accounts.add({ id: 'harin', name: '하린' });
    repository.keepWorkspace({ ...apps, members: [...apps.members, { id: 'harin', manages: true }] });
    expect(directory.linkable(shop.id, MANAGER).id).toBe(shop.id);
    expect(directory.one(shop.id, MANAGER).linkable).toBe(true);
    for (const person of ['jimin', 'harin']) {
      expect(() => directory.linkable(shop.id, person)).toThrow('프로젝트의 관리자만 Mac을 연결하거나');
      expect(directory.one(shop.id, person).linkable).toBe(false);
    }
    expect(() => directory.linkable(shop.id, 'stranger')).toThrow('프로젝트를 찾을 수 없어요.');
  });
});

describe('내가 들어간 곳', () => {
  it('프로젝트가 하나면 바로 열고, 어디에도 들어가 있지 않으면 비어 있어요', () => {
    const shop = created('Shop');
    invite(shop);
    for (const [person, manages] of [
      [MANAGER, true],
      ['jimin', false],
    ])
      expect(directory.find(person as string)).toMatchObject({
        organizations: [{ id: 'maker', title: '메이커', manages, workspaces: [{ id: apps.id }] }],
        only: shop.id,
      });

    const cafe = created('Cafe');
    const settled = {
      private: true,
      archivable: true,
      linkable: true,
      destinations: [],
      muted: false,
      individual: false,
      mapSync: { problem: expect.stringContaining('GitHub에 올리면') },
    };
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
    invite(created('Shop'));
    accounts.add({ id: 'harin', name: '하린' });
    repository.addOrganization({ id: 'studio', name: '작업실', managers: ['harin'], chiefs: [] });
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
      expect(() => directory.managedOrganization(id, person)).toThrow('조직을 찾을 수 없어요.');
    expect(() => directory.managedOrganization('studio', 'jimin')).toThrow('조직의 관리자만');
  });

  it('내가 있거나 방금까지 있던 조직이 바뀔 때만 알려요', () => {
    const shop = created('Shop');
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
    repository.addOrganization({ id: 'studio', name: '작업실', managers: ['harin'], chiefs: [] });
    expect(told).toEqual(['jimin', 'jimin', 'harin']);
  });

  it('알림을 끄거나 켜면 다른 기기에서도 보게 나에게만 알려요', () => {
    const shop = created('Shop');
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
    const shop = created('Shop');
    expect(directory.find(MANAGER).only).toBe(shop.id);
    another('lab', '연구소');
    expect(directory.find(MANAGER).only).toBeUndefined();
  });

  it('프로젝트 하나만 볼 수 있는 손님에게만 워크스페이스를 드러내지 않아요', () => {
    const [shop, cafe] = [created('Shop'), created('Cafe')];
    invite(shop);
    const shows = (person: string) => workspacesOf(person).map((each) => each.showsProjects);
    expect([shows(MANAGER), shows('jimin')]).toEqual([[true], [false]]);
    invite(cafe, true);
    expect(shows('jimin')).toEqual([true]);
    directory.archive(cafe.id, 'jimin');
    expect([directory.find('jimin').only, shows('jimin')]).toEqual([shop.id, [true]]);
  });

  it('알림을 껐는지는 프로젝트마다 나에게만 알려요', () => {
    const shop = created('Shop');
    invite(shop);
    created('Cafe');
    const muted = (person: string) =>
      workspacesOf(person).flatMap(({ projects }) => projects.map((each) => each.muted));
    mutes.add(shop.id, MANAGER);
    expect([muted(MANAGER), muted('jimin')]).toEqual([[true, false], [false]]);
    mutes.remove(shop.id, MANAGER);
    expect(muted(MANAGER)).toEqual([false, false]);
  });
});

describe('프로젝트를 볼 수 있는 사람', () => {
  it('들어가지 않은 프로젝트와 없는 프로젝트를 똑같이 답해요', () => {
    const { id } = created('Shop');
    expect(directory.refusal(id, MANAGER)).toBeUndefined();
    expect(directory.refusal(id, 'jimin')).toEqual(directory.refusal('none', 'jimin'));
    expect(directory.refusal('none', MANAGER)?.getStatus()).toBe(404);
    expect(directory.refusal(id, undefined)).toEqual(directory.refusal('none', undefined));
  });

  it('팀에서 빠지면 바로 볼 수 없어요', () => {
    const shop = created('Shop');
    const { id } = shop;
    invite(shop);
    expect(directory.refusal(id, 'jimin')).toBeUndefined();
    const team = teams.latest(id);
    teams.add(id, { ...team, members: [team.members[0]] }, MANAGER);
    expect(directory.refusal(id, 'jimin')?.getStatus()).toBe(404);
  });
});

describe('이용이 멈춘 조직', () => {
  it('거기 있는 사람에게만 멈췄다고 알리고, 바로 열 프로젝트를 고를 때는 세지 않아요', () => {
    const shop = created('Shop');
    invite(shop);
    repository.addOrganization({ id: 'studio', name: '작업실', managers: ['jimin'], chiefs: [] });
    const members = [{ id: 'jimin', manages: true }];
    repository.addWorkspace({ id: 'design', organization: 'studio', name: '디자인', members });
    expect(directory.find('jimin').only).toBeUndefined();
    admin.suspendOrganization(act('studio'));
    const problem = '이용이 정지된 조직이에요. 서비스 운영자에게 문의해 주세요.';
    expect(directory.find('jimin')).toMatchObject({
      organizations: [{ workspaces: [{ projects: [{ id: shop.id }] }] }, { title: '작업실', problem }],
      only: shop.id,
    });

    admin.suspendOrganization(act('maker'));
    expect(directory.find('jimin').only).toBeUndefined();
    expect(directory.place(shop.id)).toBeUndefined();
    accounts.add({ id: 'harin', name: '하린' });
    const answers = (person: string): number[] => [
      directory.refusal(shop.id, person)!.getStatus(),
      directory.workspaceRefusal(apps.id, person).getStatus(),
    ];
    expect([answers('jimin'), answers('harin')]).toEqual([
      [403, 403],
      [404, 404],
    ]);
    expect(() => directory.managedOrganization('maker', 'harin')).toThrow('조직을 찾을 수 없어요.');
    expect(() => created('Cafe')).toThrow(problem);
  });
});

describe('열린 프로젝트', () => {
  let shop: Project;
  let cafe: Project;
  /** 워크스페이스의 구성원이고 아직 아무 프로젝트에도 들어가지 않았어요. */
  const minji = { id: 'minji', name: '민지' };
  beforeEach(() => {
    [shop, cafe] = [created('Shop'), created('Cafe')];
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
      expect(() => directory.join(id, minji.id)).toThrow('프로젝트를 찾을 수 없어요.');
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

/** 같은 조직에서 `people`이 구성원인, 아무 프로젝트도 워크스페이스를 찾을 수 없어요. */
function another(id: string, name: string, ...people: string[]): string {
  const members = [MANAGER, ...people].map((person) => ({ id: person, manages: person === MANAGER }));
  repository.addWorkspace({ id, organization: apps.organization, name, members });
  return id;
}

describe('보관한 프로젝트', () => {
  let shop: Project;
  let cafe: Project;
  beforeEach(() => {
    [shop, cafe] = [created('Shop'), created('Cafe')];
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
    expect(() => directory.restore(shop.id, 'stranger')).toThrow('프로젝트를 찾을 수 없어요.');
    expect(directory.restore(shop.id, 'harin')).toMatchObject({ id: shop.id, archivable: true });
    expect(people.map((person) => directory.find(person))).toEqual(before);
    expect(teams.latest(shop.id)).toEqual(team);
  });
});

describe('다른 워크스페이스로 옮긴 프로젝트', () => {
  it('두 조직을 모두 관리해도 다른 조직으로는 옮기지 못해요', () => {
    const shop = created('Shop');
    repository.addOrganization({ id: 'studio', name: '작업실', managers: [MANAGER], chiefs: [] });
    const members = [{ id: MANAGER, manages: true }];
    repository.addWorkspace({ id: 'design', organization: 'studio', name: '디자인', members });
    expect(workspacesOf(MANAGER)[0].projects).toMatchObject([{ destinations: [] }]);
    expect(() => directory.move(shop.id, { workspace: 'design' }, MANAGER)).toThrow(
      '옮길 워크스페이스를 모두 관리하는',
    );
  });

  it('두 곳을 모두 관리하는 사람만 옮기고, 옮긴 곳에 없는 사람은 손님으로 그대로 봐요', () => {
    const shop = created('Shop');
    invite(shop);
    const cafe = created('Cafe');
    directory.edit(shop.id, { name: 'Shop', private: false }, MANAGER);
    accounts.add({ id: 'minji', name: '민지' });
    accounts.add({ id: 'harin', name: '하린' });
    const members = ['jimin', 'minji'].map((id) => ({ id, manages: id === 'jimin' }));
    repository.keepWorkspace({ ...apps, members: [...apps.members, ...members] });
    const lab = another('lab', '연구소', 'harin');

    const destinations = [{ id: lab, title: '연구소' }];
    expect(workspacesOf(MANAGER)[0].projects).toMatchObject([{ destinations }, { destinations }]);
    expect(workspacesOf('jimin')[0].projects).toMatchObject([{ destinations: [] }]);
    const refused = '지금 워크스페이스와 옮길 워크스페이스를 모두 관리하는 사람만 프로젝트를 옮길 수 있어요.';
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

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LEADING, led, MANAGER, teamIn } from '../../../test/base.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteDirectoryRepository } from '../../infrastructure/sqlite/sqlite-directory.repository.js';
import { acting } from '../account/account.service.js';
import type { Member } from './entities/team.entity.js';
import type { TeamService } from './team.service.js';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-team-'));
});
afterEach(() => rmSync(root, { recursive: true }));

const started = (): TeamService => teamIn(new SharedDatabase(join(root, 'pdd.db')));
const seatOf = ({ roles, manages }: Member): Pick<Member, 'roles' | 'manages'> => ({ roles, manages });

describe('팀', () => {
  afterEach(() => void vi.useRealTimers());

  it('처음에는 만든 사람이 CEO, CTO, CFO를 모두 맡아요', () => {
    const { me, members, roles, policies } = started().find();
    expect(members).toMatchObject([{ id: me, roles: roles.map(({ id }) => id) }]);
    expect(roles.map(({ label }) => label)).toEqual(['CEO', 'CTO', 'CFO']);
    expect(policies.map(({ label, needs }) => [label, needs])).toEqual([
      ['비즈니스', [{ role: roles[0].id, count: 1 }]],
      ['기술', [{ role: roles[1].id, count: 1 }]],
      ['재무', [{ role: roles[2].id, count: 1 }]],
    ]);
  });

  it('역할을 만들어 맡기고 여럿이 함께 결정하게 해요. 서버를 다시 띄워도 남아요', () => {
    const team = started();
    const [ceo, , , developer] = team.addRole({ label: ' 개발 ' }).roles;
    expect(developer).toMatchObject({ label: '개발', holders: [] });
    const { roles } = team.addMember({ name: '민지', roles: [developer.id], manages: false }).team;
    expect(roles.map(({ holders }) => holders)).toEqual([['나'], ['나'], ['나'], ['민지']]);
    const needs = [
      { role: ceo.id, count: 1 },
      { role: developer.id, count: 1 },
    ];
    const policy = { label: '값', when: '돈을 받는 것', needs };
    expect(team.editPolicy('business', policy).policies[0]).toEqual({ id: 'business', ...policy });
    expect(started().find()).toEqual(team.find());
  });

  it('팀을 바꿔도 들어온 때는 그대로이고, 나갔다가 다시 들어오면 그때로 바뀌어요', () => {
    vi.useFakeTimers({ now: 1000 });
    const team = started();
    vi.setSystemTime(2000);
    const minji = team.addMember({ name: '민지', roles: [], manages: false }).team.members[1];
    vi.setSystemTime(3000);
    team.addRole({ label: '개발' });
    const joined = (): number => acting.run({ member: minji.id }, () => team.joinedAt());
    expect([team.joinedAt(), joined()]).toEqual([1, 2]);
    team.removeMember(minji.id);
    vi.setSystemTime(4000);
    team.editMember(minji.id, seatOf(minji));
    expect(joined()).toBe(4);
  });

  it('아이디어를 컨펌할 참여자 수는 1명에서 시작하고, 팀의 사람 수보다 많게 하지 않아요', () => {
    const team = started();
    expect(team.find().ideaQuorum).toBe(1);
    expect(() => team.editIdeaQuorum({ count: 2 })).toThrow('있는 사람은 1명이에요');
    const minji = team.addMember({ name: '민지', roles: [], manages: false }).id;
    expect(team.editIdeaQuorum({ count: 2 })).toMatchObject({ ideaQuorum: 2, short: [] });
    expect(team.removeMember(minji)).toMatchObject({
      ideaQuorum: 2,
      short: ['컨펌하려면 참여자 2명이 모여야 하는데 이 프로젝트에 있는 사람은 1명이에요.'],
    });
  });

  it('결정할 사람이 모자라도 사람을 빼고, 모자란 곳을 하나씩 채우게 해요', () => {
    const team = started();
    const developer = team.addRole({ label: '개발' }).roles[3].id;
    const legal = team.addRole({ label: '법무' }).roles[4].id;
    const minji = team.addMember({ name: '민지', roles: [developer, legal], manages: false }).id;
    for (const role of [developer, legal]) {
      team.addPolicy({ label: role, when: '언제나', needs: [{ role, count: 1 }] });
    }
    const missing = (label: string): string => `${label} 역할은 1명이 결정해야 하는데 맡은 사람이 0명이에요.`;
    expect(team.removeMember(minji).short).toEqual([missing('개발'), missing('법무')]);
    expect(team.addMember({ name: '하린', roles: [developer], manages: false }).team.short).toEqual([
      missing('법무'),
    ]);
    const needs = [{ role: legal, count: 2 }];
    expect(() => team.addPolicy({ label: '계약', when: '언제나', needs })).toThrow('법무 역할은 2명이');
  });

  it('결정할 사람이 모자라게 바꾸지 않아요', () => {
    const team = started();
    const developer = team.addRole({ label: '개발' }).roles[3].id;
    const minji = team.addMember({ name: '민지', roles: [developer], manages: false }).id;
    const color = { label: '디자인', when: '색' };
    const { roles } = team.addPolicy({ ...color, needs: [{ role: developer, count: 1 }] });
    const short = '개발 역할은 1명이 결정해야 하는데 맡은 사람이 0명이에요.';
    expect(() => team.editMember(minji, { roles: [], manages: true })).toThrow(short);
    expect(() =>
      team.addPolicy({ label: '글꼴', when: '글꼴', needs: [{ role: roles[0].id, count: 2 }] }),
    ).toThrow('CEO 역할은 2명이 결정해야 하는데 맡은 사람이 1명이에요.');
    expect(() => team.removeRole(developer)).toThrow('결정을 맡고 있는 역할은 지울 수 없어요.');
    expect(() => team.addPolicy({ label: '글꼴', when: '글꼴', needs: [] })).toThrow(
      '글꼴 결정을 맡을 역할이 하나는 있어야 해요.',
    );
    expect(team.find().roles).toEqual(roles);
  });

  it('CEO, CTO, CFO와 맡은 사람은 프로젝트에서 바꾸지 못하고, 다른 역할은 함께 맡길 수 있어요', () => {
    const team = started();
    const developer = team.addRole({ label: '개발' }).roles[3].id;
    const minji = team.addMember({ name: '민지', roles: [], manages: true }).id;
    const chiefs = ['ceo', 'cto', 'cfo'];
    const changes = [
      () => team.editRole('ceo', { label: '대표' }),
      () => team.editMember(minji, { roles: ['cto'], manages: true }),
      () => team.editMember(MANAGER, { roles: ['ceo'], manages: true }),
      () => team.addMember({ name: '하린', roles: ['cfo'], manages: false }),
      () => team.removeMember(MANAGER),
    ];
    for (const change of changes)
      expect(change).toThrow('조직의 관리자가 조직의 ‘모든 사람’에서만 바꿀 수 있어요.');
    const { roles, members } = team.editMember(MANAGER, { roles: [...chiefs, developer], manages: false });
    expect(members[0].roles).toEqual([...chiefs, developer]);
    expect(roles.map(({ byOrganization }) => byOrganization)).toEqual([true, true, true, false]);
  });

  it('헷갈리는 이름이나 없는 역할은 받지 않아요', () => {
    const team = started();
    expect(() => team.addRole({ label: 'CEO' })).toThrow('이름이 같은 역할');
    expect(() => team.addMember({ name: '지민', roles: ['none'], manages: false })).toThrow(
      '역할을 찾을 수 없어요.',
    );
    expect(() => team.addMember({ name: ' ', roles: [], manages: false })).toThrow(BadRequestException);
  });

  it('팀은 관리자만 바꾸고, 로그인하지 않은 요청을 관리자가 부른 것으로 보지 않아요', () => {
    const team = started();
    const { id } = team.addMember({ name: '민지', roles: [], manages: false });
    const add = (): unknown => team.addRole({ label: '개발' });
    acting.run({ member: id }, () => {
      expect(team.find().locked).toBe('나 님만 바꿀 수 있어요.');
      expect(add).toThrow('나 님만 바꿀 수 있어요.');
      expect(() => team.invite(id)).toThrow('나 님만 바꿀 수 있어요.');
    });
    expect(() => acting.run({}, add)).toThrow('로그인해야 해요.');
  });

  it('워크스페이스의 관리자가 더하면 구성원이 되고, 프로젝트의 관리자가 더하면 이 프로젝트만 보는 손님이 돼요', () => {
    const database = new SharedDatabase(':memory:');
    const directory = new SqliteDirectoryRepository(database);
    const team = teamIn(database);
    const seat = { roles: [], manages: true };
    const minji = team.addMember({ ...seat, name: '민지' }).id;
    const jimin = team.addMember({ ...seat, name: '지민', guest: true }).id;
    const guests = (): string[] =>
      team
        .people()
        .people.filter(({ guest }) => guest)
        .map(({ name }) => name);
    expect(guests()).toEqual(['지민']);
    for (const member of [minji, jimin]) {
      acting.run({ member }, () => {
        expect(team.people().newcomer).toBe('guest');
        team.addMember({ ...seat, name: '부른 사람', guest: false });
      });
    }
    expect(guests()).toEqual(['지민', '부른 사람', '부른 사람']);

    expect(team.people().newcomer).toBe('member');
    const project = directory.project('shop')!;
    const cafe = { ...project, id: 'cafe', folder: '/Cafe', private: false };
    directory.addProject(cafe);
    expect(team.people().newcomer).toBe('choice');
    directory.keepProject({ ...cafe, archivedAt: 1 });
    expect(team.people().newcomer).toBe('member');
  });

  it('워크스페이스에 있는 사람은 초대하지 않고 더하고, 손님에게는 누가 있는지 보여 주지 않아요', () => {
    const team = started();
    const minji = team.addMember({ name: '민지', roles: [], manages: false }).id;
    const jimin = team.addMember({ name: '지민', roles: [], manages: true, guest: true }).id;
    team.removeMember(minji);
    const seat = { roles: [], manages: false };
    acting.run({ member: jimin }, () => {
      expect(team.people().candidates).toEqual([]);
      expect(() => team.editMember(minji, seat)).toThrow(NotFoundException);
    });
    expect(team.people().candidates).toMatchObject([{ id: minji, name: '민지' }]);
    expect(team.editMember(minji, seat).members.at(-1)).toMatchObject({ id: minji, name: '민지' });
    expect(team.people().candidates).toEqual([]);
  });

  it('초대 코드는 그 사람이 들어간 모든 곳의 관리자만 만들어서, 남의 자리를 가로채지 못해요', () => {
    const team = started();
    const minji = team.addMember({ name: '민지', roles: [], manages: false }).id;
    const jimin = team.addMember({ name: '지민', roles: [], manages: true, guest: true }).id;
    acting.run({ member: jimin }, () => {
      const blocked =
        '이 사람이 있는 워크스페이스와 프로젝트를 모두 관리하는 사람만 초대 코드를 만들 수 있어요. 이 사람이 조직의 관리자나 CEO, CTO, CFO면 조직의 관리자여야 해요.';
      expect(team.people().people[1].blocked).toBe(blocked);
      expect(() => team.invite(minji)).toThrow(blocked);
      const own = team.addMember({ name: '하린', roles: [], manages: false }).id;
      expect(team.invite(own).code).toEqual(expect.any(String));
    });
  });

  it('역할을 지우면 맡은 사람에게서도 빠져요', () => {
    const team = started();
    const { id } = team.addRole({ label: '개발' }).roles[3];
    team.addMember({ name: '민지', roles: [id], manages: false });
    expect(team.removeRole(id).members[1].roles).toEqual([]);
  });

  it('관리자를 여럿 두고, 마지막 관리자는 나가거나 내려오지 못해요', () => {
    const database = new SharedDatabase(join(root, 'pdd.db'));
    const team = teamIn(database);
    const { me } = team.find();
    const [mine] = team.find().members;
    const only = '관리자가 한 명뿐이에요. 다른 관리자를 먼저 지정해 주세요.';
    expect(team.people().people[0].kept).toBe(only);
    expect(() => team.removeMember(me)).toThrow(only);
    expect(() => team.editMember(me, { ...seatOf(mine), manages: false })).toThrow(only);

    const minji = team.addMember({ name: '민지', roles: [], manages: true }).id;
    led(
      database,
      LEADING.map((chief) => ({ ...chief, person: minji })),
    );
    acting.run({ member: minji }, () => {
      expect(team.find().locked).toBeUndefined();
      expect(team.removeMember(me).members).toMatchObject([{ id: minji }]);
    });
    expect(team.find().locked).toBe('민지 님만 바꿀 수 있어요.');
  });

  it('관리자가 아니어도 스스로 나가고, 남은 빼지 못해요', () => {
    const team = started();
    const [minji, harin] = ['민지', '하린'].map(
      (name) => team.addMember({ name, roles: [], manages: false }).id,
    );
    acting.run({ member: minji }, () => {
      expect(() => team.removeMember(harin)).toThrow('나 님만 바꿀 수 있어요.');
      expect(team.removeMember(minji).members).toHaveLength(2);
    });
  });

  it('없는 것은 바꾸지 않아요', () => {
    const team = started();
    expect(() => team.editRole('none', { label: '개발' })).toThrow(NotFoundException);
    expect(() => team.removeMember('none')).toThrow(NotFoundException);
    expect(() => team.removePolicy('none')).toThrow(NotFoundException);
  });
});

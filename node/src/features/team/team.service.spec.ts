import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SqliteDatabase } from '../../infrastructure/sqlite/sqlite-database.js';
import { SqliteTeamRepository } from '../../infrastructure/sqlite/sqlite-team.repository.js';
import type { Team } from './entities/team.entity.js';
import { TeamService } from './team.service.js';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-team-'));
});
afterEach(() => rmSync(root, { recursive: true }));

const started = (): TeamService =>
  new TeamService(new SqliteTeamRepository(new SqliteDatabase(join(root, 'pdd.db'))));

describe('팀', () => {
  it('처음에는 서버를 띄운 사람이 모두 결정해요', () => {
    const { me, members, roles, policies } = started().find();
    expect(members).toMatchObject([{ id: me, roles: [roles[0].id] }]);
    expect(policies.map(({ label, needs }) => [label, needs])).toEqual([
      ['비즈니스', [{ role: roles[0].id, count: 1 }]],
      ['기술', [{ role: roles[0].id, count: 1 }]],
    ]);
  });

  it('역할을 만들어 맡기고 여럿이 함께 결정하게 해요. 서버를 다시 띄워도 남아요', () => {
    const team = started();
    const [planner, developer] = team.addRole({ label: ' 개발 ' }).roles;
    expect(developer.label).toBe('개발');
    team.addMember({ name: '민지', email: 'minji@example.com', roles: [developer.id] });
    const needs = [
      { role: planner.id, count: 1 },
      { role: developer.id, count: 1 },
    ];
    const policy = { label: '값', when: '돈을 받는 것', needs };
    expect(team.editPolicy('business', policy).policies[0]).toEqual({ id: 'business', ...policy });
    expect(started().find()).toEqual(team.find());
  });

  it('아이디어를 컨펌할 참여자 수는 1명에서 시작하고, 팀의 사람 수보다 많게 하지 않아요', () => {
    const team = started();
    expect(team.find().ideaQuorum).toBe(1);
    expect(() => team.editIdeaQuorum({ count: 2 })).toThrow('사람이 1명이에요');
    const minji = team.addMember({ name: '민지', roles: [] }).members[1].id;
    expect(team.editIdeaQuorum({ count: 2 })).toMatchObject({ ideaQuorum: 2, short: [] });
    expect(team.removeMember(minji)).toMatchObject({
      ideaQuorum: 2,
      short: ['컨펌하려면 참여자 2명이 모여야 하는데 사람이 1명이에요.'],
    });
  });

  it('결정할 사람이 모자라도 사람을 빼고, 모자란 곳을 하나씩 채우게 해요', () => {
    const team = started();
    const developer = team.addRole({ label: '개발' }).roles[1].id;
    const legal = team.addRole({ label: '법무' }).roles[2].id;
    const minji = team.addMember({ name: '민지', roles: [developer, legal] }).members[1].id;
    for (const role of [developer, legal]) {
      team.addPolicy({ label: role, when: '언제나', needs: [{ role, count: 1 }] });
    }
    const missing = (label: string): string => `${label} 역할은 1명이 결정해야 하는데 맡은 사람이 0명이에요.`;
    expect(team.removeMember(minji).short).toEqual([missing('개발'), missing('법무')]);
    expect(team.addMember({ name: '하린', roles: [developer] }).short).toEqual([missing('법무')]);
    const needs = [{ role: legal, count: 2 }];
    expect(() => team.addPolicy({ label: '계약', when: '언제나', needs })).toThrow('법무 역할은 2명이');
  });

  it('결정할 사람이 모자라게 바꾸지 않아요', () => {
    const team = started();
    const { me, roles } = team.find();
    const short = '기획 역할은 1명이 결정해야 하는데 맡은 사람이 0명이에요.';
    expect(() => team.editMember(me, { name: '나', roles: [] })).toThrow(short);
    expect(() =>
      team.addPolicy({ label: '디자인', when: '색', needs: [{ role: roles[0].id, count: 2 }] }),
    ).toThrow('기획 역할은 2명이 결정해야 하는데 맡은 사람이 1명이에요.');
    expect(() => team.removeRole(roles[0].id)).toThrow('결정을 맡고 있는 역할은 지울 수 없어요.');
    expect(() => team.addPolicy({ label: '디자인', when: '색', needs: [] })).toThrow(
      '디자인 결정을 맡을 역할이 하나는 있어야 해요.',
    );
    expect(team.find().roles).toEqual(roles);
  });

  it('누구인지 헷갈리는 이름이나 주소는 받지 않아요', () => {
    const team = started();
    expect(() => team.addRole({ label: '기획' })).toThrow('이름이 같은 역할');
    team.addMember({ name: '민지', email: 'minji@example.com', roles: [] });
    expect(() => team.addMember({ name: '지민', email: 'Minji@example.com', roles: [] })).toThrow(
      '이메일이 같은 사람',
    );
    expect(() => team.addMember({ name: '지민', roles: ['none'] })).toThrow('없는 역할');
    expect(() => team.addMember({ name: ' ', roles: [] })).toThrow(BadRequestException);
  });

  it('역할이 PRD를 확정하던 때의 팀은 그 역할이 처음 정해 둔 결정을 맡아요', () => {
    const repository = new SqliteTeamRepository(new SqliteDatabase(join(root, 'pdd.db')));
    const needs = [{ role: 'planner', count: 1 }];
    const { me, ...team } = started().find();
    repository.add({ ...team, policies: [{ kind: 'prd', needs }] as unknown as Team['policies'] }, me);
    expect(started().find().policies).toMatchObject([
      { id: 'business', needs },
      { id: 'tech', needs },
    ]);
  });

  it('역할을 지우면 맡은 사람에게서도 빠져요', () => {
    const team = started();
    const { id } = team.addRole({ label: '개발' }).roles[1];
    team.addMember({ name: '민지', roles: [id] });
    expect(team.removeRole(id).members[1].roles).toEqual([]);
  });

  it('서버를 띄운 사람은 빼지 않고, 없는 것은 바꾸지 않아요', () => {
    const team = started();
    expect(() => team.removeMember(team.find().me)).toThrow('서버를 띄운 사람은 뺄 수 없어요.');
    expect(() => team.editRole('none', { label: '개발' })).toThrow(NotFoundException);
    expect(() => team.removeMember('none')).toThrow(NotFoundException);
    expect(() => team.removePolicy('none')).toThrow(NotFoundException);
  });
});

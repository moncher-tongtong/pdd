import { isDeepStrictEqual } from 'node:util';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Place } from '../../place.js';
import { newId } from '../../utils/id.util.js';
import { shapeErrors } from '../../utils/shape.util.js';
import { AccountService, actor } from '../account/account.service.js';
import type { Person } from '../account/entities/account.entity.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import type { Chief, Workspace } from '../directory/entities/directory.entity.js';
import { DirectoryRepository } from '../directory/interfaces/directory-repository.interface.js';
import { CHIEFS, FIRST_POLICIES, TEAM_SPECS } from './constants/team.constant.js';
import type { Member, Newcomer, Policy, Role, Team } from './entities/team.entity.js';
import type {
  NewMemberResponse,
  TeamPeopleResponse,
  TeamResponse,
} from './interfaces/team-response.interface.js';
import { TeamRepository } from './interfaces/team-repository.interface.js';

const NO_MANAGER = '관리자가 한 명뿐이에요. 다른 관리자를 먼저 지정해 주세요.';

/** 누가 어떤 역할을 맡고, 무엇을 결정할 수 있는지 정해요. */
@Injectable()
export class TeamService {
  constructor(
    private readonly teamRepository: TeamRepository,
    private readonly directoryRepository: DirectoryRepository,
    private readonly accountService: AccountService,
    private readonly place: Place,
  ) {}

  find(): TeamResponse {
    const me = actor();
    const team = this.team();
    return {
      ...team,
      roles: team.roles.map((role) => ({
        ...role,
        holders: holdersOf(role.id, team).map(({ name }) => name),
        byOrganization: isChief(role.id),
      })),
      me,
      locked: notManager({ ...team, me }, '바꿀'),
      short: shortagesIn(team).map(({ told }) => told),
    };
  }

  /** 누가 보든 같은 팀이에요. 서버가 스스로 하는 일은 보는 사람이 없어서 이것을 읽어요. */
  team(): Team {
    return this.teamRepository.latest(this.place.id);
  }

  member(id: string | undefined): Member | undefined {
    return this.team().members.find((member) => member.id === id);
  }

  /** 이 사람의 지금 이름이에요. 나간 사람의 것도 있어요. */
  name(id: string): string {
    return this.accountService.person(id).name;
  }

  /** 이 사람이 지금 맡은 역할의 이름이에요. */
  roles(id: string): string[] {
    const { roles } = this.team();
    return roles.filter((role) => this.member(id)?.roles.includes(role.id)).map(({ label }) => label);
  }

  /** 사람이 한 말마다 그 사람의 지금 이름을 붙여요. */
  named<Said extends { member?: string }>(messages: Said[]): (Said & { name?: string })[] {
    return messages.map((said) => ({ ...said, name: said.member && this.name(said.member) }));
  }

  /** 내가 이 프로젝트에 들어온 때예요. */
  joinedAt(): number {
    return this.teamRepository.joinedAt(this.place.id, actor());
  }

  /** 사람마다 계정과 자리를 함께 내놓아요. 더할 수 있는 사람은 관리자이면서 워크스페이스에 있는 사람에게만 보여 줘요. */
  people(): TeamPeopleResponse {
    const { me, locked, members } = this.find();
    const workspace = this.workspace();
    const isHere = (person: string): boolean => workspace.members.some(({ id }) => id === person);
    const isAlone = members.filter(({ manages }) => manages).length === 1;
    return {
      people: members.map((member) => {
        const kept = member.manages && isAlone ? NO_MANAGER : undefined;
        return { ...member, ...this.accountService.find(member.id, me), guest: !isHere(member.id), kept };
      }),
      candidates:
        locked || !isHere(me)
          ? []
          : workspace.members
              .filter(({ id }) => !members.some((member) => member.id === id))
              .map(({ id }) => this.accountService.person(id)),
      newcomer: this.newcomer(workspace),
    };
  }

  invite(id: string): InviteResponse {
    this.assertManager();
    return this.accountService.invite(this.existing(id).id, actor());
  }

  addRole(form: unknown): TeamResponse {
    const role = { ...shaped<Omit<Role, 'id'>>(form, 'role'), id: newId() };
    return this.save((team) => ({ ...team, roles: [...team.roles, role] }));
  }

  editRole(id: string, form: unknown): TeamResponse {
    const role = { ...shaped<Omit<Role, 'id'>>(form, 'role'), id };
    return this.save((team) => ({ ...team, roles: replaced(team.roles, role) }));
  }

  removeRole(id: string): TeamResponse {
    return this.save((team) => ({
      ...team,
      roles: without(team.roles, id),
      members: team.members.map((member) => ({
        ...member,
        roles: member.roles.filter((role) => role !== id),
      })),
    }));
  }

  /** 초대 코드로 들어올 사람을 더해요. 워크스페이스의 관리자가 더하면 워크스페이스에도 들어가요. */
  addMember(form: unknown): NewMemberResponse {
    const { guest, ...seat } = shaped<Omit<Member, 'id'> & { guest?: boolean }>(form, 'member');
    const member = { ...seat, id: newId() };
    return this.directoryRepository.atomically(() => {
      const team = this.save((team) => ({ ...team, members: [...team.members, member] }));
      const workspace = this.workspace();
      if (!guest && this.newcomer(workspace) !== 'guest') {
        const members = [...workspace.members, { id: member.id, manages: false }];
        this.directoryRepository.keepWorkspace({ ...workspace, members });
      }
      return { id: member.id, team };
    });
  }

  /** 맡은 일을 바꿔요. 아직 팀에 없어도 더할 수 있는 사람이면 더해요. */
  editMember(id: string, form: unknown): TeamResponse {
    const seat = shaped<Pick<Member, 'roles' | 'manages'>>(form, 'seat');
    const candidate = this.people().candidates.find((person) => person.id === id);
    return this.save((team) => ({
      ...team,
      members: candidate
        ? [...team.members, { ...candidate, ...seat }]
        : replaced(team.members, { ...this.existing(id), ...seat }),
    }));
  }

  /** 관리자가 빼거나 스스로 나가요. 결정할 사람이 모자라게 되어도 빼고, 남은 사람이 `short`를 보고 채워요. */
  removeMember(id: string): TeamResponse {
    if (id !== actor()) this.assertManager();
    const team = this.team();
    const next = { ...team, members: without(team.members, id) };
    assertSound(team, next);
    this.keep(next);
    return this.find();
  }

  addPolicy(form: unknown): TeamResponse {
    const policy = { ...shaped<Omit<Policy, 'id'>>(form, 'policy'), id: newId() };
    return this.save((team) => ({ ...team, policies: [...team.policies, policy] }));
  }

  editPolicy(id: string, form: unknown): TeamResponse {
    const policy = { ...shaped<Omit<Policy, 'id'>>(form, 'policy'), id };
    return this.save((team) => ({ ...team, policies: replaced(team.policies, policy) }));
  }

  removePolicy(id: string): TeamResponse {
    return this.save((team) => ({ ...team, policies: without(team.policies, id) }));
  }

  editIdeaQuorum(form: unknown): TeamResponse {
    const { count } = shaped<{ count: number }>(form, 'quorum');
    return this.save((team) => ({ ...team, ideaQuorum: count }));
  }

  private save(change: (team: Team) => Team): TeamResponse {
    this.assertManager();
    const team = this.team();
    const next = change(team);
    assertSound(team, next);
    const shorter = shorterThan(team, next);
    if (shorter) throw new ConflictException(shorter);
    this.keep(next);
    return this.find();
  }

  private existing(id: string): Member {
    const member = this.member(id);
    if (!member) throw new NotFoundException('이미 프로젝트에서 나간 사람이에요.');
    return member;
  }

  private assertManager(): void {
    const { locked } = this.find();
    if (locked) throw new ForbiddenException(locked);
  }

  private workspace(): Workspace {
    return this.directoryRepository.workspaceOf(this.place.id);
  }

  /** 게스트로 둘지는, 구성원이 되면 더 보게 될 프로젝트가 있을 때만 물어요. */
  private newcomer({ id, members }: Workspace): Newcomer {
    if (!members.some((member) => member.id === actor() && member.manages)) return 'guest';
    const others = this.directoryRepository
      .projectsIn(id)
      .filter((project) => project.id !== this.place.id && !project.archivedAt);
    return others.some((project) => !project.private) ? 'choice' : 'member';
  }

  private keep(next: Team): void {
    this.teamRepository.add(this.place.id, next, actor());
  }
}

/** 새 프로젝트의 팀이에요. 조직의 CEO, CTO, CFO가 함께 들어가요. */
export const foundedBy = (founder: Person, chiefs: Chief[]): Team =>
  withChiefs(
    {
      roles: [...CHIEFS],
      members: [{ ...founder, roles: [], manages: true }],
      policies: FIRST_POLICIES,
      ideaQuorum: 1,
    },
    chiefs,
  );

const isChief = (role: string): boolean => CHIEFS.some(({ id }) => id === role);

/** 조직이 정한 사람만 CEO, CTO, CFO로 둬요. 없던 사람은 더하고, 역할을 내려놓은 사람은 팀에 남겨요. */
export function withChiefs(team: Team, chiefs: Chief[]): Team {
  const rolesOf = (person: string): string[] =>
    chiefs.filter((chief) => chief.person === person).map(({ role }) => role);
  const missing = [...new Set(chiefs.map(({ person }) => person))].filter(
    (person) => !team.members.some(({ id }) => id === person),
  );
  return {
    ...team,
    members: [
      ...team.members.map((member) => ({
        ...member,
        roles: [...rolesOf(member.id), ...member.roles.filter((role) => !isChief(role))],
      })),
      ...missing.map((id) => ({ id, name: '', roles: rolesOf(id), manages: false })),
    ],
  };
}

function assertSound(before: Team, next: Team): void {
  const isLast = managersIn(before).length > 0 && managersIn(next).length === 0;
  const problem = isLast ? NO_MANAGER : (chiefConflict(before, next) ?? conflictIn(next));
  if (problem) throw new ConflictException(problem);
}

function chiefConflict(before: Team, next: Team): string | undefined {
  const told = ({ roles, members }: Team): string[] =>
    [
      ...roles.filter(({ id }) => isChief(id)).map(({ id, label }) => `${id} ${label}`),
      ...members.flatMap(({ id, roles }) => roles.filter(isChief).map((role) => `${id} ${role}`)),
    ].toSorted();
  return isDeepStrictEqual(told(before), told(next))
    ? undefined
    : 'CEO, CTO, CFO 역할과 맡은 사람은 조직의 관리자가 조직의 ‘모든 사람’에서만 바꿀 수 있어요.';
}

/** 양식에 적힌 것을 다듬어요. 빈 칸은 적지 않은 것으로 봐요. */
function shaped<Form>(form: unknown, name: string): Form {
  const filled =
    typeof form === 'object' && form !== null
      ? Object.fromEntries(
          Object.entries(form)
            .map(([key, value]): [string, unknown] => [key, typeof value === 'string' ? value.trim() : value])
            .filter(([, value]) => value !== ''),
        )
      : form;
  const errors = shapeErrors(filled, TEAM_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

function replaced<Item extends { id: string }>(items: Item[], next: Item): Item[] {
  if (!items.some(({ id }) => id === next.id)) throw new NotFoundException('이미 지워졌어요.');
  return items.map((item) => (item.id === next.id ? next : item));
}

function without<Item extends { id: string }>(items: Item[], id: string): Item[] {
  if (!items.some((item) => item.id === id)) throw new NotFoundException('이미 지워졌어요.');
  return items.filter((item) => item.id !== id);
}

function twice(values: string[]): string | undefined {
  return values.find((value, index) => values.indexOf(value) !== index);
}

/** 누구인지 헷갈리거나 서로 맞지 않는 곳을 알려요. */
function conflictIn({ roles, members, policies }: Team): string | undefined {
  const role = twice(roles.map(({ label }) => label));
  if (role) return `이름이 같은 역할이 있어요: ${role}`;
  const policy = twice(policies.map(({ label }) => label));
  if (policy) return `이름이 같은 결정이 있어요: ${policy}`;
  const known = (id: string): boolean => roles.some((item) => item.id === id);
  if (!members.every((member) => member.roles.every(known))) return '역할을 찾을 수 없어요.';
  for (const { label, needs } of policies) {
    if (!needs.length) return `${label} 결정을 맡을 역할이 하나는 있어야 해요.`;
    if (!needs.every((need) => known(need.role))) return '결정을 맡고 있는 역할은 지울 수 없어요.';
    if (twice(needs.map((need) => need.role))) return '같은 역할을 두 번 적었어요.';
  }
  return undefined;
}

interface Shortage {
  /** 모자란 역할의 id예요. 컨펌할 참여자가 모자라면 없어요. */
  role?: string;
  missing: number;
  told: string;
}

const holdersOf = (role: string, { members }: Team): Member[] =>
  members.filter((member) => member.roles.includes(role));

function shortagesIn(team: Team): Shortage[] {
  const { roles, members, policies, ideaQuorum } = team;
  const needs = policies.flatMap((policy) => policy.needs);
  return [
    {
      missing: ideaQuorum - members.length,
      told: `컨펌하려면 참여자 ${ideaQuorum}명이 모여야 하는데 이 프로젝트에 있는 사람은 ${members.length}명이에요.`,
    },
    ...roles.map(({ id, label }) => {
      const need = Math.max(0, ...needs.filter(({ role }) => role === id).map(({ count }) => count));
      const count = holdersOf(id, team).length;
      return {
        role: id,
        missing: need - count,
        told: `${label} 역할은 ${need}명이 결정해야 하는데 맡은 사람이 ${count}명이에요.`,
      };
    }),
  ].filter(({ missing }) => missing > 0);
}

/** 바꾸고 나면 결정할 사람이 더 모자라게 되는 곳이에요. 이미 모자라던 곳은 조금씩 채울 수 있게 막지 않아요. */
function shorterThan(before: Team, after: Team): string | undefined {
  const missing = new Map(shortagesIn(before).map((shortage) => [shortage.role, shortage.missing]));
  return shortagesIn(after).find((shortage) => shortage.missing > (missing.get(shortage.role) ?? 0))?.told;
}

export const nameOf = (id: string, { members }: Team): string =>
  members.find((member) => member.id === id)?.name ?? '나간 사람';

const managersIn = ({ members }: Team): string[] =>
  members.filter(({ manages }) => manages).map(({ id }) => id);

/** 일을 맡은 사람 가운데 팀에 남은 사람이에요. 모두 나갔으면 관리자가 이어받아요. */
export function heldBy(ids: string[], team: Team): string[] {
  const left = ids.filter((id) => team.members.some((member) => member.id === id));
  return left.length ? left : managersIn(team);
}

type Reader = Team & Pick<TeamResponse, 'me'>;

/** 이 사람들이 아니라서 내가 할 수 없는 까닭이에요. */
function notAmong(ids: string[], team: Reader, what: string): string | undefined {
  if (ids.includes(team.me)) return undefined;
  const names = ids.map((id) => `${nameOf(id, team)} 님`).join(', ');
  return `${names || '관리자'}만 ${what} 수 있어요.`;
}

export const notManager = (team: Reader, what: string): string | undefined =>
  notAmong(managersIn(team), team, what);

/** 올린 사람의 일이라 내가 할 수 없는 까닭이에요. */
export const notAuthor = (author: string, team: Reader, what: string): string | undefined =>
  notAmong(heldBy([author], team), team, what);

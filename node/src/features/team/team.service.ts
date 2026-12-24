import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { userInfo } from 'node:os';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { shapeErrors } from '../../utils/shape.util.js';
import { FIRST_POLICIES, OWNER, TEAM_SPECS } from './constants/team.constant.js';
import type { Member, Need, Policy, Role, Team } from './entities/team.entity.js';
import type { TeamResponse } from './interfaces/team-response.interface.js';
import { TeamRepository } from './interfaces/team-repository.interface.js';

const newId = (): string => randomUUID().slice(0, 8);

/** 지금 처리하는 요청을 부른 사람이에요. 요청 없이 서버가 스스로 하는 일이면 비어 있고, 서버를 띄운 사람이 한 것으로 봐요. */
export const acting = new AsyncLocalStorage<{ member?: string }>();

/** 누가 어떤 역할을 맡고, 무엇을 결정할 수 있는지 정해요. */
@Injectable()
export class TeamService {
  constructor(private readonly teamRepository: TeamRepository) {}

  /** 가드를 빠뜨린 자리가 있어도 로그인하지 않은 사람을 주인으로 보지 않아요. */
  find(): TeamResponse {
    const { member: me } = acting.getStore() ?? { member: OWNER };
    if (!me) throw new UnauthorizedException('로그인해야 해요.');
    const team = this.team();
    return {
      ...team,
      me,
      locked: me === OWNER ? undefined : onlyFor(OWNER, team, '팀을 바꿀'),
    };
  }

  member(id: string | undefined): Member | undefined {
    return this.team().members.find((member) => member.id === id);
  }

  memberWith(email: string): Member | undefined {
    return this.team().members.find((member) => member.email?.toLowerCase() === email.toLowerCase());
  }

  existing(id: string): Member {
    const member = this.member(id);
    if (!member) throw new NotFoundException('이미 지워졌어요.');
    return member;
  }

  /** 계정을 만든 사람이 스스로 적은 이름과 이메일이에요. */
  introduce(id: string, told: Required<Pick<Member, 'name' | 'email'>>): void {
    const team = this.team();
    this.keep({ ...team, members: replaced(team.members, { ...this.existing(id), ...told }) }, id);
  }

  assertOwner(): void {
    const { locked } = this.find();
    if (locked) throw new ForbiddenException(locked);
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

  addMember(form: unknown): TeamResponse {
    const member = { ...shaped<Omit<Member, 'id'>>(form, 'member'), id: newId() };
    return this.save((team) => ({ ...team, members: [...team.members, member] }));
  }

  editMember(id: string, form: unknown): TeamResponse {
    const member = { ...shaped<Omit<Member, 'id'>>(form, 'member'), id };
    if (this.member(id)?.email && !member.email)
      throw new BadRequestException('이메일로 로그인해서 비울 수 없어요.');
    return this.save((team) => ({ ...team, members: replaced(team.members, member) }));
  }

  removeMember(id: string): TeamResponse {
    if (id === OWNER) throw new ConflictException('서버를 띄운 사람은 뺄 수 없어요.');
    return this.save((team) => ({ ...team, members: without(team.members, id) }));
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
    this.assertOwner();
    this.keep(change(this.team()), this.find().me);
    return this.find();
  }

  private team(): Team {
    const team = { ...alone(), ...this.teamRepository.latest() };
    return { ...team, policies: handedOver(team) };
  }

  private keep(team: Team, author: string): void {
    const problem = conflictIn(team);
    if (problem) throw new ConflictException(problem);
    this.teamRepository.add(team, author);
  }
}

/** 아직 아무것도 정하지 않았을 때예요. 서버를 띄운 사람이 혼자 모두 결정해요. */
function alone(): Team {
  const role = { id: 'planner', label: '기획' };
  return {
    roles: [role],
    members: [{ id: OWNER, name: userInfo().username, roles: [role.id] }],
    policies: FIRST_POLICIES.map((policy) => ({ ...policy, needs: [{ role: role.id, count: 1 }] })),
    ideaQuorum: 1,
  };
}

/** 역할이 PRD를 확정하던 때의 팀이면 그 역할에게 처음 정해 둔 결정을 모두 맡겨요. */
function handedOver({ policies }: Team): Policy[] {
  const old = (policies as { kind?: string; needs: Need[] }[]).find(({ kind }) => kind === 'prd');
  return old ? FIRST_POLICIES.map((policy) => ({ ...policy, needs: old.needs })) : policies;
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

/** 이대로 두면 결정이 끝나지 않거나 누구인지 헷갈리는 곳을 알려요. */
function conflictIn({ roles, members, policies, ideaQuorum }: Team): string | undefined {
  const role = twice(roles.map(({ label }) => label));
  if (role) return `이름이 같은 역할이 있어요: ${role}`;
  const policy = twice(policies.map(({ label }) => label));
  if (policy) return `이름이 같은 결정이 있어요: ${policy}`;
  const email = twice(members.flatMap((member) => (member.email ? [member.email.toLowerCase()] : [])));
  if (email) return `이메일이 같은 사람이 있어요: ${email}`;
  const known = (id: string): boolean => roles.some((item) => item.id === id);
  if (!members.every((member) => member.roles.every(known))) return '없는 역할을 맡겼어요.';
  if (members.length < ideaQuorum) {
    return `컨펌하려면 참여자 ${ideaQuorum}명이 모여야 하는데 사람이 ${members.length}명이에요.`;
  }
  for (const { label, needs } of policies) {
    if (!needs.length) return `${label} 결정을 맡을 역할이 하나는 있어야 해요.`;
    if (!needs.every((need) => known(need.role))) return '결정을 맡고 있는 역할은 지울 수 없어요.';
    if (twice(needs.map((need) => need.role))) return '같은 역할을 두 번 적었어요.';
    for (const need of needs) {
      const count = members.filter((member) => member.roles.includes(need.role)).length;
      if (count >= need.count) continue;
      const short = roles.find((item) => item.id === need.role)!;
      return `${short.label} 역할은 ${need.count}명이 결정해야 하는데 맡은 사람이 ${count}명이에요.`;
    }
  }
  return undefined;
}

export const nameOf = (id: string, { members }: Team): string =>
  members.find((member) => member.id === id)?.name ?? '나간 사람';

/** 이 사람이 아니면 할 수 없는 까닭이에요. */
export const onlyFor = (id: string, team: Team, what: string): string =>
  `${nameOf(id, team)} 님만 ${what} 수 있어요.`;

/** 일을 맡은 사람 가운데 팀에 남은 사람이에요. 모두 나갔으면 서버를 띄운 사람이 이어받아요. */
export function heldBy(ids: string[], { members }: Team): string[] {
  const left = ids.filter((id) => members.some((member) => member.id === id));
  return left.length ? left : [OWNER];
}

/** 올린 사람의 일이라 내가 할 수 없는 까닭이에요. */
export function notAuthor(author: string, team: TeamResponse, what: string): string | undefined {
  const [holder] = heldBy([author], team);
  return holder === team.me ? undefined : onlyFor(holder, team, what);
}

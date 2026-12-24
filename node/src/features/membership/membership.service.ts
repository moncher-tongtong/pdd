import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { newId } from '../../utils/id.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { AccountService, actor } from '../account/account.service.js';
import { OWNER } from '../account/constants/account.constant.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { KnownProject, Workspace } from '../directory/entities/directory.entity.js';
import { DirectoryRepository } from '../directory/interfaces/directory-repository.interface.js';
import { MEMBERSHIP_SPECS } from './constants/membership.constant.js';
import type {
  MembershipResponse,
  NewPersonResponse,
  Rank,
  WorkspacePersonResponse,
  WorkspaceProjectResponse,
} from './interfaces/membership-response.interface.js';

const OWNER_KEPT = '서버를 띄운 사람은 언제나 관리자예요.';
const SELF_KEPT = '내 자리는 다른 관리자가 바꿔요.';

/** 워크스페이스의 사람을 정해요. 사람과 프로젝트는 부른 사람이 있는 줄 알아도 되는 것만 보여 줘요. */
@Injectable()
export class MembershipService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly accountRepository: AccountRepository,
    private readonly accountService: AccountService,
    private readonly directoryService: DirectoryService,
  ) {}

  find(id: string): MembershipResponse {
    const workspace = this.existing(id);
    const { name, members } = workspace;
    const me = actor();
    const known = this.known(id);
    const inside = known.flatMap(({ team }) => team.members.map((member) => member.id));
    const guests = [...new Set(inside)].filter((person) => !members.some((member) => member.id === person));
    const told = (person: string, rank: Rank): WorkspacePersonResponse => ({
      ...this.accountService.person(person),
      ...this.accountService.find(person, me),
      rank,
      projects: known
        .filter(({ team }) => team.members.some((member) => member.id === person))
        .map(({ project }) => project.name),
      kept: keptFor(person, me),
    });
    return {
      id,
      title: this.directoryService.title(workspace),
      name,
      me,
      locked: lockedFor(workspace, me),
      people: [
        ...members.map((member) => told(member.id, member.manages ? 'manager' : 'member')),
        ...guests.map((person) => told(person, 'guest')),
      ],
      projects: known.map(toldProject),
    };
  }

  /** 조직에 아직 이름이 없으면 함께 정해요. 워크스페이스가 둘이 되면 어느 조직의 것인지 보여 줘야 해요. */
  create(form: unknown): MembershipResponse {
    const { name, organization: chosen } = shaped<{ name: string; organization?: string }>(
      form,
      'newWorkspace',
    );
    const organization = this.directoryService.organizationOf(actor());
    if (!organization)
      throw new ForbiddenException(
        '서버를 띄운 사람만 워크스페이스를 만들 수 있어요. 첫 프로젝트를 맡긴 뒤에 만들어요.',
      );
    const organizationName = organization.name ?? chosen;
    if (!organizationName) throw new BadRequestException('조직의 이름도 적어야 해요.');
    const id = newId();
    this.directoryRepository.atomically(() => {
      this.directoryRepository.keepOrganization({ ...organization, name: organizationName });
      const members = [{ id: actor(), manages: true }];
      this.directoryRepository.keepWorkspace({ id, organization: organization.id, name, members });
    });
    return this.find(id);
  }

  rename(id: string, form: unknown): MembershipResponse {
    const { name } = shaped<{ name: string }>(form, 'workspace');
    this.directoryRepository.keepWorkspace({ ...this.managed(id), name });
    return this.find(id);
  }

  /** 초대 코드로 들어오면 열린 프로젝트를 보고 들어가는 구성원이 돼요. */
  add(id: string, form: unknown): NewPersonResponse {
    const { name } = shaped<{ name: string }>(form, 'newcomer');
    const workspace = this.managed(id);
    const person = newId();
    this.directoryRepository.atomically(() => {
      this.accountRepository.add({ id: person, name });
      const members = [...workspace.members, { id: person, manages: false }];
      this.directoryRepository.keepWorkspace({ ...workspace, members });
    });
    return { id: person, workspace: this.find(id) };
  }

  regrade(id: string, person: string, form: unknown): MembershipResponse {
    const { manages } = shaped<{ manages: boolean }>(form, 'seat');
    const workspace = this.managed(id);
    this.assertMovable(id, person);
    const seat = { id: person, manages };
    const members = workspace.members.some((member) => member.id === person)
      ? workspace.members.map((member) => (member.id === person ? seat : member))
      : [...workspace.members, seat];
    this.directoryRepository.keepWorkspace({ ...workspace, members });
    return this.find(id);
  }

  /** 맡던 일은 프로젝트에 남은 사람이 이어받아요. */
  remove(id: string, person: string): MembershipResponse {
    const workspace = this.managed(id);
    this.assertMovable(id, person);
    this.directoryService.remove(person, [workspace], actor());
    return this.find(id);
  }

  invite(id: string, person: string): InviteResponse {
    this.managed(id);
    this.assertHere(id, person);
    return this.accountService.invite(person, actor());
  }

  private known(id: string): KnownProject[] {
    return this.directoryService.known(actor()).filter(({ project }) => project.workspace === id);
  }

  /** 손님에게는 없는 워크스페이스와 똑같이 답해요. */
  private existing(id: string): Workspace {
    const workspace = this.directoryRepository.workspaces().find((item) => item.id === id);
    if (workspace?.members.some((member) => member.id === actor())) return workspace;
    throw new NotFoundException('없는 워크스페이스예요.');
  }

  private managed(id: string): Workspace {
    const workspace = this.existing(id);
    const locked = lockedFor(workspace, actor());
    if (locked) throw new ForbiddenException(locked);
    return workspace;
  }

  private assertHere(id: string, person: string): void {
    if (!this.find(id).people.some((item) => item.id === person))
      throw new NotFoundException('이미 내보냈어요.');
  }

  private assertMovable(id: string, person: string): void {
    this.assertHere(id, person);
    const kept = keptFor(person, actor());
    if (kept) throw new ConflictException(kept);
  }
}

function keptFor(person: string, me: string): string | undefined {
  if (person === OWNER) return OWNER_KEPT;
  return person === me ? SELF_KEPT : undefined;
}

const lockedFor = ({ members }: Workspace, me: string): string | undefined =>
  members.some(({ id, manages }) => id === me && manages)
    ? undefined
    : '워크스페이스의 관리자만 바꿀 수 있어요.';

const toldProject = ({ project, team, enters }: KnownProject): WorkspaceProjectResponse => ({
  id: project.id,
  name: project.name,
  private: project.private,
  managers: team.members.filter(({ manages }) => manages).map(({ name }) => name),
  people: team.members.length,
  enters,
});

function shaped<Form>(form: unknown, name: string): Form {
  const filled = tidied(form);
  const errors = shapeErrors(filled, MEMBERSHIP_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

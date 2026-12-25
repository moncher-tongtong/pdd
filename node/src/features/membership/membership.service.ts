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

const ORGANIZATION_KEPT =
  '조직의 관리자라서 여기서 바꿀 수 없어요. 조직의 ‘모든 사람’에서 먼저 관리자 권한을 해제해 주세요.';
const CHIEF_KEPT =
  '조직의 CEO, CTO, CFO는 내보낼 수 없어요. 조직의 ‘모든 사람’에서 먼저 다른 사람에게 역할을 맡겨 주세요.';
const SELF_KEPT = '내 권한은 다른 관리자만 바꿀 수 있어요.';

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
    const known = this.directoryService.known(id, me);
    const inside = known.flatMap(({ team }) => team.members.map((member) => member.id));
    const guests = [...new Set(inside)].filter((person) => !members.some((member) => member.id === person));
    const told = (person: string, rank: Rank): WorkspacePersonResponse => ({
      ...this.accountService.person(person),
      ...this.accountService.find(person, me),
      rank,
      projects: known
        .filter(({ team }) => team.members.some((member) => member.id === person))
        .map(({ project }) => project.name),
      kept: this.keptFor(person, workspace),
    });
    return {
      id,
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

  /** 조직의 관리자가 모두 관리자로, CEO, CTO, CFO가 구성원으로 들어가요. */
  create(form: unknown): MembershipResponse {
    const { organization, name } = shaped<{ organization: string; name: string }>(form, 'newWorkspace');
    const { managers, chiefs } = this.directoryService.managedOrganization(organization, actor());
    const people = new Set([...managers, ...chiefs.map(({ person }) => person)]);
    const members = [...people].map((person) => ({ id: person, manages: managers.includes(person) }));
    const id = newId();
    this.directoryRepository.addWorkspace({ id, organization, name, members });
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
      this.directoryService.seat(workspace, person, false);
    });
    return { id: person, workspace: this.find(id) };
  }

  regrade(id: string, person: string, form: unknown): MembershipResponse {
    const { manages } = shaped<{ manages: boolean }>(form, 'seat');
    const workspace = this.managed(id);
    this.assertMovable(workspace, person);
    this.directoryService.seat(workspace, person, manages);
    return this.find(id);
  }

  /** 맡던 일은 프로젝트에 남은 사람이 이어받아요. */
  remove(id: string, person: string): MembershipResponse {
    const workspace = this.managed(id);
    this.assertMovable(workspace, person);
    const { chiefs } = this.directoryRepository.organization(workspace.organization)!;
    if (chiefs.some((chief) => chief.person === person)) throw new ConflictException(CHIEF_KEPT);
    this.directoryService.remove(person, [workspace], actor());
    return this.find(id);
  }

  invite(id: string, person: string): InviteResponse {
    this.managed(id);
    this.assertHere(id, person);
    return this.accountService.invite(person, actor());
  }

  /** 손님에게는 없는 워크스페이스와 똑같이 답해요. */
  private existing(id: string): Workspace {
    const workspace = this.directoryRepository.workspace(id);
    if (!workspace?.members.some((member) => member.id === actor()))
      throw new NotFoundException('워크스페이스를 찾을 수 없어요.');
    this.directoryService.assertOpen(workspace.organization);
    return workspace;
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

  private assertMovable(workspace: Workspace, person: string): void {
    this.assertHere(workspace.id, person);
    const kept = this.keptFor(person, workspace);
    if (kept) throw new ConflictException(kept);
  }

  private keptFor(person: string, { organization }: Workspace): string | undefined {
    if (this.directoryRepository.organization(organization)!.managers.includes(person))
      return ORGANIZATION_KEPT;
    return person === actor() ? SELF_KEPT : undefined;
  }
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

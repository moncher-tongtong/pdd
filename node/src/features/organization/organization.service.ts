import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { newId } from '../../utils/id.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { AccountService, actor } from '../account/account.service.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { Chief, Organization } from '../directory/entities/directory.entity.js';
import { DirectoryRepository } from '../directory/interfaces/directory-repository.interface.js';
import { CHIEFS } from '../team/constants/team.constant.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { ORGANIZATION_SPECS } from './constants/organization.constant.js';
import type {
  NewOrganizationResponse,
  OrganizationPersonResponse,
  OrganizationResponse,
  OrganizationSeatResponse,
} from './interfaces/organization-response.interface.js';

const LAST_MANAGER =
  '조직을 관리할 수 있는 사람이 한 명뿐이라 바꿀 수 없어요. 다른 관리자가 로그인한 뒤에 바꿔 주세요.';

/** 조직을 만들고, 조직의 이름과 모든 워크스페이스에 있는 사람을 다뤄요. 만드는 것 말고는 조직의 관리자만 써요. */
@Injectable()
export class OrganizationService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly accountService: AccountService,
    private readonly directoryService: DirectoryService,
  ) {}

  create(form: unknown): NewOrganizationResponse {
    const { name } = shaped<{ name: string }>(form, 'organization');
    const [id, workspace, me] = [newId(), newId(), actor()];
    this.directoryRepository.atomically(() => {
      this.directoryRepository.addOrganization({
        id,
        name,
        managers: [me],
        chiefs: CHIEFS.map(({ id: role }) => ({ role, person: me })),
      });
      const members = [{ id: me, manages: true }];
      this.directoryRepository.addWorkspace({ id: workspace, organization: id, name, members });
    });
    return { id, workspace };
  }

  find(id: string): OrganizationResponse {
    return this.told(this.managed(id));
  }

  rename(id: string, form: unknown): OrganizationResponse {
    const { name } = shaped<{ name: string }>(form, 'organization');
    this.directoryRepository.keepOrganization({ ...this.managed(id), name });
    return this.find(id);
  }

  regrade(id: string, person: string, form: unknown): OrganizationResponse {
    const { manages } = shaped<{ manages: boolean }>(form, 'seat');
    const organization = this.managed(id);
    const { kept } = this.person(organization, person);
    if (kept && !manages) throw new ConflictException(kept);
    const others = without(organization.managers, person);
    const next = { ...organization, managers: manages ? [...others, person] : others };
    this.directoryRepository.atomically(() => {
      this.directoryRepository.keepOrganization(next);
      if (!manages) return;
      for (const workspace of this.directoryRepository.workspacesIn(id))
        this.directoryService.seat(workspace, person, true);
    });
    return this.told(next);
  }

  /** 맡으면 조직의 모든 프로젝트에 들어가요. */
  appoint(id: string, role: string, person: string): OrganizationResponse {
    const organization = this.managed(id);
    this.person(organization, person);
    const chief = { role: chiefRole(role), person };
    return this.lead({ ...organization, chiefs: [...withoutChief(organization.chiefs, chief), chief] });
  }

  /** 맡은 사람이 없으면 결정이 모두 멈춰서, 마지막 사람은 내려놓지 못해요. */
  dismiss(id: string, role: string, person: string): OrganizationResponse {
    const organization = this.managed(id);
    const chiefs = withoutChief(organization.chiefs, { role: chiefRole(role), person });
    assertLed(chiefs);
    return this.lead({ ...organization, chiefs });
  }

  /** 받아 둔 초대 코드도 거둬요. 남겨 두면 다시 더했을 때 옛 코드로 들어올 수 있어요. */
  remove(id: string, person: string): OrganizationResponse {
    const organization = this.managed(id);
    const { kept } = this.person(organization, person);
    if (kept) throw new ConflictException(kept);
    const chiefs = organization.chiefs.filter((chief) => chief.person !== person);
    assertLed(chiefs);
    const next = { ...organization, managers: without(organization.managers, person), chiefs };
    this.directoryRepository.atomically(() => {
      this.directoryRepository.keepOrganization(next);
      this.directoryService.remove(person, this.directoryRepository.workspacesIn(id), actor());
      this.accountRepository.removeInvite(person);
    });
    return this.told(next);
  }

  invite(id: string, person: string): InviteResponse {
    return this.accountService.invite(this.person(this.managed(id), person).id, actor());
  }

  private lead(organization: Organization): OrganizationResponse {
    this.directoryRepository.atomically(() => {
      this.directoryRepository.keepOrganization(organization);
      this.directoryService.seatChiefs(organization, actor());
    });
    return this.told(organization);
  }

  private managed(id: string): Organization {
    return this.directoryService.managedOrganization(id, actor());
  }

  private person(organization: Organization, person: string): OrganizationPersonResponse {
    const found = this.told(organization).people.find((item) => item.id === person);
    if (!found) throw new NotFoundException('이미 내보냈어요.');
    return found;
  }

  /** 스스로 관리자를 그만두거나 나간 사람에게도 바뀐 것을 답하게, 볼 수 있는지는 부르는 쪽이 먼저 봐요. */
  private told({ id, name, managers, chiefs }: Organization): OrganizationResponse {
    const me = actor();
    const workspaces = this.directoryRepository.workspacesIn(id).map((workspace) => ({
      ...workspace,
      projects: this.directoryRepository.projectsIn(workspace.id).map((project) => ({
        name: project.archivedAt ? `${project.name} (보관)` : project.name,
        people: this.teamRepository.latest(project.id).members.map((member) => member.id),
      })),
    }));
    const people = workspaces.flatMap(({ members, projects }) => [
      ...members.map((member) => member.id),
      ...projects.flatMap((project) => project.people),
    ]);
    const seats = (person: string): OrganizationSeatResponse[] =>
      workspaces.flatMap(({ id, name, members, projects }): OrganizationSeatResponse[] => {
        const seat = members.find((member) => member.id === person);
        const inside = projects.filter((project) => project.people.includes(person));
        if (!seat && !inside.length) return [];
        const rank = seat ? (seat.manages ? 'manager' : 'member') : 'guest';
        return [{ id, title: name, rank, projects: inside.map(({ name }) => name) }];
      });
    // 아직 들어오지 않았거나 이용이 멈춘 관리자만 남으면 조직을 다룰 사람이 없어요.
    const isLast = (person: string): boolean =>
      managers.includes(person) &&
      !without(managers, person).some(
        (manager) =>
          this.accountService.person(manager).login && !this.accountRepository.isSuspended(manager),
      );
    return {
      id,
      name,
      me,
      roles: [...CHIEFS],
      people: [...new Set(people)].map((person): OrganizationPersonResponse => ({
        ...this.accountService.person(person),
        ...this.accountService.find(person, me),
        manages: managers.includes(person),
        roles: chiefs.filter((chief) => chief.person === person).map(({ role }) => role),
        workspaces: seats(person),
        kept: isLast(person) ? LAST_MANAGER : undefined,
      })),
    };
  }
}

const without = (people: string[], person: string): string[] => people.filter((id) => id !== person);

const withoutChief = (chiefs: Chief[], { role, person }: Chief): Chief[] =>
  chiefs.filter((chief) => chief.role !== role || chief.person !== person);

function chiefRole(id: string): Chief['role'] {
  const role = CHIEFS.find((chief) => chief.id === id);
  if (!role) throw new NotFoundException('역할을 찾을 수 없어요.');
  return role.id;
}

function assertLed(chiefs: Chief[]): void {
  const empty = CHIEFS.filter(({ id }) => !chiefs.some(({ role }) => role === id));
  if (empty.length) {
    const labels = empty.map(({ label }) => label).join(', ');
    throw new ConflictException(`${labels} 역할을 맡은 사람이 없게 돼요. 먼저 다른 사람에게 맡겨 주세요.`);
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  const filled = tidied(form);
  const errors = shapeErrors(filled, ORGANIZATION_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

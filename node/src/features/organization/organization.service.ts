import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { AccountService, actor } from '../account/account.service.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { Organization } from '../directory/entities/directory.entity.js';
import { DirectoryRepository } from '../directory/interfaces/directory-repository.interface.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { ORGANIZATION_SPECS } from './constants/organization.constant.js';
import type {
  OrganizationPersonResponse,
  OrganizationResponse,
  OrganizationSeatResponse,
} from './interfaces/organization-response.interface.js';

/** 조직의 이름과, 모든 워크스페이스에 있는 사람을 다뤄요. 서버를 띄운 사람만 써요. */
@Injectable()
export class OrganizationService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly accountService: AccountService,
    private readonly directoryService: DirectoryService,
  ) {}

  find(id: string): OrganizationResponse {
    const organization = this.existing(id);
    const me = actor();
    const projects = this.directoryRepository.projects().map((project) => ({
      workspace: project.workspace,
      name: project.archivedAt ? `${project.name} (보관)` : project.name,
      people: this.teamRepository.latest(project.id).members.map((member) => member.id),
    }));
    const workspaces = this.directoryRepository.workspaces().map((workspace) => ({
      ...workspace,
      title: this.directoryService.title(workspace),
      projects: projects.filter((project) => project.workspace === workspace.id),
    }));
    const people = workspaces.flatMap(({ members, projects }) => [
      ...members.map((member) => member.id),
      ...projects.flatMap((project) => project.people),
    ]);
    const seats = (person: string): OrganizationSeatResponse[] =>
      workspaces.flatMap(({ id, title, members, projects }): OrganizationSeatResponse[] => {
        const seat = members.find((member) => member.id === person);
        const inside = projects.filter((project) => project.people.includes(person));
        if (!seat && !inside.length) return [];
        const rank = seat ? (seat.manages ? 'manager' : 'member') : 'guest';
        return [{ id, title, rank, projects: inside.map(({ name }) => name) }];
      });
    return {
      ...organization,
      me,
      people: [...new Set(people)].map((person): OrganizationPersonResponse => ({
        ...this.accountService.person(person),
        ...this.accountService.find(person, me),
        workspaces: seats(person),
        kept: person === me ? '서버를 띄운 사람은 내보낼 수 없어요.' : undefined,
      })),
    };
  }

  rename(id: string, form: unknown): OrganizationResponse {
    const organization = this.existing(id);
    const filled = tidied(form);
    const errors = shapeErrors(filled, ORGANIZATION_SPECS, 'organization', '$');
    if (errors.length) throw new BadRequestException(errors);
    this.directoryRepository.keepOrganization({ ...organization, ...(filled as { name: string }) });
    return this.find(id);
  }

  /** 받아 둔 초대 코드도 거둬요. 남겨 두면 다시 들어왔을 때 옛 코드로 비밀번호를 바꿀 수 있어요. */
  remove(id: string, person: string): OrganizationResponse {
    const { kept } = this.person(id, person);
    if (kept) throw new ConflictException(kept);
    this.directoryRepository.atomically(() => {
      this.directoryService.remove(person, this.directoryRepository.workspaces(), actor());
      this.accountRepository.removeInvite(person);
    });
    return this.find(id);
  }

  invite(id: string, person: string): InviteResponse {
    return this.accountService.invite(this.person(id, person).id, actor());
  }

  /** 다룰 수 없는 사람에게는 없는 조직과 똑같이 답해요. */
  private existing(id: string): Organization {
    const organization = this.directoryService.organizationOf(actor());
    if (organization?.id !== id) throw new NotFoundException('없는 조직이에요.');
    return organization;
  }

  private person(id: string, person: string): OrganizationPersonResponse {
    const found = this.find(id).people.find((item) => item.id === person);
    if (!found) throw new NotFoundException('이미 내보냈어요.');
    return found;
  }
}

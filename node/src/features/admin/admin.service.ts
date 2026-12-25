import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { SWITCHES } from '../feature-switch/constants/feature-switch.constant.js';
import type { SwitchId } from '../feature-switch/entities/feature-switch.entity.js';
import { ADMIN_SPECS, AUDIT_COUNT } from './constants/admin.constant.js';
import type {
  AdminOrganization,
  AdminPerson,
  AdminSwitch,
  Audit,
  Operator,
} from './entities/admin.entity.js';
import { AdminRepository } from './interfaces/admin-repository.interface.js';
import { ProjectData } from './interfaces/project-data.interface.js';

/** 운영자가 조직과 사람을 멈추고 되살리고 지우고, 기능을 끄고 켜요. 지우는 것은 되돌릴 수 없어서 멈춘 것만, 이름을 그대로 적었을 때만 지워요. */
@Injectable()
export class AdminService {
  /** 파일을 지우고 있는 조직이에요. 그 사이에 되살리면 고객이 다시 쓰는 것까지 지우게 돼서, 마칠 때까지 바꾸지 못해요. */
  private readonly deleting = new Set<string>();

  constructor(
    private readonly adminRepository: AdminRepository,
    private readonly projectData: ProjectData,
  ) {}

  organizations(): AdminOrganization[] {
    return this.adminRepository.organizations();
  }

  /** 멈추면 프로젝트의 앱도 닫아요. 되살린 뒤에 누가 열면 만들던 것을 이어 가고, 쓰던 답이나 PRD는 사람이 다시 시켜요. */
  async setOrganizationSuspension(id: string, form: unknown, operator: Operator): Promise<AdminOrganization> {
    const { suspended, reason } = shaped<SuspensionForm>(form, 'suspension');
    const act = { operator, target: id, label: this.changeable(id).name, reason };
    if (suspended) {
      this.adminRepository.suspendOrganization(act);
      await Promise.all(
        this.adminRepository.projectsIn(id).map((project) => this.projectData.close(project)),
      );
    } else {
      this.adminRepository.restoreOrganization(act);
    }
    return this.organization(id);
  }

  /** 파일부터 지워요. 그 사이에 꺼져도 멈춘 조직이 남아 있어서 다시 지울 수 있어요. */
  async deleteOrganization(id: string, form: unknown, operator: Operator): Promise<void> {
    const { name, reason } = shaped<{ name: string; reason: string }>(form, 'organizationDeletion');
    const { name: label, suspended } = this.changeable(id);
    if (!suspended) throw new ConflictException('이용이 정지된 조직만 지울 수 있어요.');
    if (name !== label) throw new BadRequestException('입력한 이름이 조직의 이름과 달라요.');
    this.deleting.add(id);
    try {
      for (const project of this.adminRepository.projectsIn(id)) await this.projectData.erase(project);
      this.adminRepository.deleteOrganization({ operator, target: id, label, reason });
    } finally {
      this.deleting.delete(id);
    }
  }

  people(): AdminPerson[] {
    return this.adminRepository.people();
  }

  setPersonSuspension(id: string, form: unknown, operator: Operator): AdminPerson {
    const { suspended, reason } = shaped<SuspensionForm>(form, 'suspension');
    const act = { operator, target: id, label: this.person(id).login, reason };
    if (suspended) this.adminRepository.suspendPerson(act);
    else this.adminRepository.restorePerson(act);
    return this.person(id);
  }

  /** 조직에 남은 사람을 지우면 그 조직이 관리자를 잃을 수 있어서 지우지 않아요. */
  deletePerson(id: string, form: unknown, operator: Operator): void {
    const { login, reason } = shaped<{ login: string; reason: string }>(form, 'personDeletion');
    const { login: label, suspended, organizations } = this.person(id);
    if (!suspended) throw new ConflictException('이용이 정지된 계정만 지울 수 있어요.');
    if (login !== label) throw new BadRequestException('입력한 아이디가 이 사람의 GitHub 아이디와 달라요.');
    if (organizations.length) {
      const names = organizations.map(({ name }) => name).join(', ');
      throw new ConflictException(
        `아직 조직에 있는 사람이에요. 조직의 관리자에게 내보내 달라고 하거나 혼자 관리하던 조직이면 조직부터 지워 주세요: ${names}`,
      );
    }
    this.adminRepository.deletePerson({ operator, target: id, label, reason });
  }

  switches(): AdminSwitch[] {
    return (Object.keys(SWITCHES) as SwitchId[]).map((id) => this.switchOf(id));
  }

  setSwitch(id: string, form: unknown, operator: Operator): AdminSwitch {
    const { isOn, reason } = shaped<{ isOn: boolean; reason: string }>(form, 'switch');
    const known = switchId(id);
    const label = `${SWITCHES[known].label} · 전체 조직 · ${stateOf(isOn)}`;
    this.adminRepository.setSwitch({ operator, target: known, label, reason }, known, isOn);
    return this.switchOf(known);
  }

  setOrganizationSwitch(id: string, organization: string, form: unknown, operator: Operator): AdminSwitch {
    const { isOn, reason } = shaped<{ isOn: boolean | null; reason: string }>(form, 'organizationSwitch');
    const known = switchId(id);
    const { name } = this.organization(organization);
    const set = isOn === null ? '전체 설정 따르기' : stateOf(isOn);
    const label = `${SWITCHES[known].label} · ${name} · ${set}`;
    this.adminRepository.setOrganizationSwitch(
      { operator, target: organization, label, reason },
      known,
      isOn,
    );
    return this.switchOf(known);
  }

  audits(): Audit[] {
    return this.adminRepository.audits(AUDIT_COUNT);
  }

  private switchOf(id: SwitchId): AdminSwitch {
    const { label, guide } = SWITCHES[id];
    return { id, label, guide, ...this.adminRepository.switched(id) };
  }

  private changeable(id: string): AdminOrganization {
    if (this.deleting.has(id)) throw new ConflictException('지우고 있는 조직이에요.');
    return this.organization(id);
  }

  private organization(id: string): AdminOrganization {
    const organization = this.adminRepository.organization(id);
    if (!organization) throw new NotFoundException('조직을 찾을 수 없어요.');
    return organization;
  }

  private person(id: string): AdminPerson {
    const person = this.adminRepository.person(id);
    if (!person) throw new NotFoundException('계정을 찾을 수 없어요.');
    return person;
  }
}

interface SuspensionForm {
  suspended: boolean;
  reason: string;
}

const stateOf = (isOn: boolean): string => (isOn ? '켬' : '끔');

function switchId(id: string): SwitchId {
  if (!Object.hasOwn(SWITCHES, id)) throw new NotFoundException('기능을 찾을 수 없어요.');
  return id as SwitchId;
}

function shaped<Form>(form: unknown, name: string): Form {
  const filled = tidied(form);
  const errors = shapeErrors(filled, ADMIN_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

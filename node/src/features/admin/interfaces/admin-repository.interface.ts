import type { SwitchId } from '../../feature-switch/entities/feature-switch.entity.js';
import type { Act, AdminOrganization, AdminPerson, AdminSwitch, Audit } from '../entities/admin.entity.js';

/** 모든 조직과 사람, 끄고 켜는 기능을 운영자에게 내놓아요. 바꾸는 것은 저마다 기록과 함께 적거나 함께 없던 일로 해요. */
export abstract class AdminRepository {
  /** 먼저 만든 것부터예요. */
  abstract organizations(): AdminOrganization[];
  abstract organization(id: string): AdminOrganization | undefined;
  /** 보관한 것까지, 이 조직에 있는 프로젝트의 id예요. */
  abstract projectsIn(organization: string): string[];
  /** 먼저 들어온 사람부터예요. */
  abstract people(): AdminPerson[];
  abstract person(id: string): AdminPerson | undefined;
  /** 끄거나 켠 적이 없으면 모두에게 켜져 있어요. */
  abstract switched(id: SwitchId): Pick<AdminSwitch, 'isOn' | 'overrides'>;
  /** 나중에 한 일부터 `count`개까지예요. */
  abstract audits(count: number): Audit[];

  abstract suspendOrganization(act: Act): void;
  abstract restoreOrganization(act: Act): void;
  /** 조직의 모든 줄을 지워요. 자리만 만들어 두고 어느 조직에도 남지 않은 사람도, 다른 조직에서 내보낸 것까지 함께 지워요. */
  abstract deleteOrganization(act: Act): void;
  /** 로그인한 곳과 이 사람이 만든 초대까지 거둬요. */
  abstract suspendPerson(act: Act): void;
  abstract restorePerson(act: Act): void;
  /** 한 일은 남아서 누구였는지만 지워요. 앞서 이 사람에게 한 일의 기록에서도 이름을 비워요. */
  abstract deletePerson(act: Act): void;
  /** 조직마다 따로 정한 것은 그대로 남아요. */
  abstract setSwitch(act: Act, id: SwitchId, isOn: boolean): void;
  /** `act.target`의 조직에만 끄거나 켜요. `null`이면 따로 정한 것을 거둬요. */
  abstract setOrganizationSwitch(act: Act, id: SwitchId, isOn: boolean | null): void;
}

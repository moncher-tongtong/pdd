import type { Person } from '../../account/entities/account.entity.js';
import type { AccountResponse } from '../../account/interfaces/account-response.interface.js';
import type { Organization } from '../../directory/entities/directory.entity.js';
import type { Role } from '../../team/entities/team.entity.js';
import type { Rank } from '../../membership/interfaces/membership-response.interface.js';

/** 한 사람이 들어가 있는 워크스페이스예요. */
export interface OrganizationSeatResponse {
  /** 워크스페이스의 id예요. */
  id: string;
  title: string;
  rank: Rank;
  /** 그 워크스페이스에서 들어간 프로젝트의 이름이에요. 보관한 것은 이름 뒤에 알려요. */
  projects: string[];
}

export interface OrganizationPersonResponse extends Person, AccountResponse {
  /** 조직의 관리자인지예요. */
  manages: boolean;
  /** 조직에서 맡은 역할의 id예요. */
  roles: string[];
  workspaces: OrganizationSeatResponse[];
  /** 이 사람을 내보내거나 관리자에서 내릴 수 없는 까닭이에요. */
  kept?: string;
}

export interface NewOrganizationResponse {
  id: string;
  /** 함께 만든 워크스페이스의 id예요. */
  workspace: string;
}

export interface OrganizationResponse extends Pick<Organization, 'id' | 'name'> {
  /** 지금 쓰고 있는 사람의 id예요. */
  me: string;
  /** 조직이 맡을 사람을 정하는 역할이에요. */
  roles: Role[];
  /** 초대받은 프로젝트만 보는 손님까지 있어요. */
  people: OrganizationPersonResponse[];
}

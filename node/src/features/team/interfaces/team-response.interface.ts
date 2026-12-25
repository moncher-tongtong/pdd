import type { Person } from '../../account/entities/account.entity.js';
import type { AccountResponse } from '../../account/interfaces/account-response.interface.js';
import type { Member, Newcomer, Role, Team } from '../entities/team.entity.js';

export interface RoleResponse extends Role {
  /** 맡은 사람의 이름이에요. */
  holders: string[];
  /** 조직이 맡을 사람을 정해서 프로젝트에서는 바꿀 수 없는 역할인지예요. */
  byOrganization: boolean;
}

export interface TeamResponse extends Team {
  roles: RoleResponse[];
  /** 지금 쓰고 있는 사람의 id예요. */
  me: string;
  /** 내가 바꿀 수 없는 까닭이에요. */
  locked?: string;
  /** 사람이 빠져서 끝낼 수 없게 된 결정이에요. 사람을 더하거나 규칙을 바꿔야 해요. */
  short: string[];
}

export interface NewMemberResponse {
  /** 더한 사람의 id예요. */
  id: string;
  team: TeamResponse;
}

export interface TeamPersonResponse extends Member, AccountResponse {
  /** 워크스페이스에는 없고 이 프로젝트만 보는 사람이에요. */
  guest: boolean;
  /** 이 사람을 빼거나 관리자에서 내릴 수 없는 까닭이에요. */
  kept?: string;
}

export interface TeamPeopleResponse {
  people: TeamPersonResponse[];
  /** 워크스페이스에 있어서 초대 코드 없이 바로 더할 수 있는 사람이에요. */
  candidates: Person[];
  newcomer: Newcomer;
}

import type { Person } from '../../account/entities/account.entity.js';
import type { AccountResponse } from '../../account/interfaces/account-response.interface.js';
import type { Grade } from '../../directory/entities/directory.entity.js';
import type { RANKS } from '../constants/membership.constant.js';

export type Rank = (typeof RANKS)[number];

export interface WorkspacePersonResponse extends Person, AccountResponse {
  rank: Rank;
  /** 들어간 프로젝트의 이름이에요. 내가 있는 줄 아는 것만 있어요. */
  projects: string[];
  /** 이 사람을 내보내거나 관리자에서 내릴 수 없는 까닭이에요. */
  kept?: string;
}

export interface WorkspaceProjectResponse {
  id: string;
  name: string;
  /** 초대한 사람만 있는 줄 알아요. */
  private: boolean;
  /** 관리자의 이름이에요. 아무도 없으면 비어 있어요. */
  managers: string[];
  /** 들어간 사람의 수예요. */
  people: number;
  /** 내가 들어가면 무엇이 되는지예요. 들어가도 달라지지 않으면 없어요. */
  enters?: Grade;
}

export interface MembershipResponse {
  id: string;
  title: string;
  /** 정하기 전에는 없어요. */
  name?: string;
  /** 지금 쓰고 있는 사람의 id예요. */
  me: string;
  /** 이름과 사람을 내가 바꿀 수 없는 까닭이에요. */
  locked?: string;
  people: WorkspacePersonResponse[];
  /** 내가 있는 줄 아는 프로젝트예요. */
  projects: WorkspaceProjectResponse[];
}

export interface NewPersonResponse {
  /** 더한 사람의 id예요. */
  id: string;
  workspace: MembershipResponse;
}

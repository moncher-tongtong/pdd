import type { SwitchId } from '../../feature-switch/entities/feature-switch.entity.js';
import type { AUDIT_ACTIONS } from '../constants/admin.constant.js';

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** 서비스를 운영하는 사람이에요. 고객으로 로그인했는지와는 상관없어요. */
export interface Operator {
  /** GitHub의 id예요. */
  id: number;
  login: string;
}

export interface Suspension {
  /** 멈춘 때예요. 1970년부터 센 초예요. */
  at: number;
  /** 운영자끼리만 보는 까닭이에요. */
  reason: string;
}

/** 운영자가 보는 조직이에요. 워크스페이스와 프로젝트는 고객이 이름을 적은 것이라 수만 세요. */
export interface AdminOrganization {
  id: string;
  name: string;
  /** 1970년부터 센 초예요. */
  createdAt: number;
  workspaces: number;
  /** 보관한 것까지예요. */
  projects: number;
  /** 로그인한 적이 있는 사람만 세요. */
  people: number;
  /** 관리자가 GitHub에서 쓰는 이름이에요. */
  managers: string[];
  /** 여기 있는 사람 가운데 누구든 마지막으로 서비스를 쓴 때예요. 1970년부터 센 초이고, 아무도 쓰지 않았으면 없어요. */
  lastUsedAt?: number;
  /** 멈추지 않았으면 없어요. */
  suspended?: Suspension;
}

/** 운영자가 보는 사람이에요. 로그인한 적이 있는 사람만이에요. */
export interface AdminPerson {
  id: string;
  login: string;
  name: string;
  /** 1970년부터 센 초예요. */
  createdAt: number;
  /** 1970년부터 센 초이고, 로그인을 마치지 않았으면 없어요. */
  lastSeenAt?: number;
  organizations: { id: string; name: string }[];
  /** 멈추지 않았으면 없어요. */
  suspended?: Suspension;
}

/** 운영자가 모두에게나 조직마다 끄고 켜는 기능이에요. */
export interface AdminSwitch {
  id: SwitchId;
  label: string;
  /** 켜 두면 고객이 무엇을 할 수 있는지예요. */
  guide: string;
  /** 따로 정하지 않은 조직에서 쓸 수 있는지예요. */
  isOn: boolean;
  /** 따로 정한 조직이에요. 먼저 만든 것부터예요. */
  overrides: { organization: { id: string; name: string }; isOn: boolean }[];
}

/** 운영자가 조직이나 사람, 기능 하나를 바꾸는 일이에요. 바꾸는 것은 모두 이것을 받아서, 남기지 않고는 바꿀 수 없어요. */
export interface Act {
  operator: Operator;
  /** 바꿀 조직이나 사람의 id예요. 모두에게 바꾸는 기능이면 그 기능의 id예요. */
  target: string;
  /** 그때 부르던 이름이에요. 기능이면 누구에게 어떻게 바꿨는지까지예요. */
  label: string;
  reason: string;
}

/** 운영자가 한 일의 기록이에요. */
export interface Audit extends Omit<Act, 'operator'> {
  id: number;
  /** 1970년부터 센 초예요. */
  at: number;
  /** 운영자가 GitHub에서 쓰던 이름이에요. */
  operator: string;
  action: AuditAction;
}

import type { ServerPlanChange } from '../../../utils/server-plan.util.js';
import type { PrdAsk } from '../../request-prd/entities/request-prd.entity.js';
import type { PRD_STAGES, TASK_KINDS, TASK_STATES } from '../constants/task.constant.js';

export type TaskKind = (typeof TASK_KINDS)[number];
/** 쉬고 있는 구현을 이어 가려고 받는 결정이에요. */
export type BuildTaskKind = Extract<TaskKind, 'merge' | 'build' | 'hosting'>;
export type TaskState = (typeof TASK_STATES)[number];
export type PrdStage = (typeof PRD_STAGES)[number];

/** 사람이 결정해야 다음으로 가는 일이에요. */
export interface Task {
  id: string;
  kind: TaskKind;
  requestId: string;
  /** `ask`일 때 답할 물음이에요. */
  ask?: PrdAsk;
  /** `merge`나 `build`일 때 저절로 이어 가지 못한 까닭이에요. */
  reason?: string;
  /** `hosting`일 때 확정할 서버 구성이에요. */
  hosting?: ServerPlanChange;
  /** 보고 결정할 PRD의 판이에요. 내용이 바뀌면 다른 결정이 돼요. */
  prdVersion: number;
  /** 1970년부터 센 초예요. */
  createdAt: number;
  state: TaskState;
  votes: Vote[];
  /** 같은 사람이 나중에 다르게 결정해서 `votes`에서 빠진 것이에요. */
  replaced: Vote[];
}

/** 쉬고 있는 구현을 이어 가려고 물을 것이에요. */
export type BuildQuestion =
  { kind: 'merge' | 'build'; reason: string } | { kind: 'hosting'; hosting: ServerPlanChange };

/** 쉬고 있던 구현을 어떻게 이어 갈지 정한 것이에요. */
export interface BuildDecision {
  requestId: string;
  kind: BuildTaskKind;
  /** 돌려보내면서 적은 고칠 것이에요. 받아들였으면 없어요. */
  note?: string;
}

export interface Vote {
  member: string;
  /** 맡고 있던 역할의 이름이에요. 나중에 바뀌어도 알 수 있게 결정할 때의 것을 적어요. */
  roles: string[];
  approve: boolean;
  /** 물음에 정한 답이나 돌려보내는 까닭이에요. */
  note?: string;
  createdAt: number;
}

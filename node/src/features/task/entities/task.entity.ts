import type { TaskKind } from '../../team/entities/team.entity.js';
import type { TASK_STATES } from '../constants/task.constant.js';

export type TaskState = (typeof TASK_STATES)[number];

/** 사람이 결정해야 다음으로 가는 일이에요. */
export interface Task {
  id: string;
  kind: TaskKind;
  requestId: string;
  /** 보고 결정할 PRD의 판이에요. 내용이 바뀌면 다른 결정이 돼요. */
  prdVersion: number;
  /** 1970년부터 센 초예요. */
  createdAt: number;
  state: TaskState;
  votes: Vote[];
}

/** 이름과 역할은 나중에 바뀌어도 알 수 있게 결정할 때의 것을 적어요. */
export interface Vote {
  member: string;
  name: string;
  /** 맡고 있던 역할의 이름이에요. */
  roles: string[];
  approve: boolean;
  /** 돌려보낼 때 고칠 것이에요. */
  note?: string;
  createdAt: number;
}

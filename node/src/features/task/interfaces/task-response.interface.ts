import type { Task } from '../entities/task.entity.js';

export interface TaskResponse extends Task {
  /** 어느 요청의 결정인지예요. */
  label: string;
  /** 기다리는 동안 어느 역할이 몇 명 더 필요한지예요. 끝났으면 비어 있어요. */
  needs: NeedProgress[];
  /** 내가 결정할 차례인지예요. */
  mine: boolean;
  /** 지금 내가 결정할 수 없는 까닭이에요. */
  blocked?: string;
}

export interface NeedProgress {
  label: string;
  count: number;
  done: number;
}

import type { Prd } from '../../request-prd/entities/request-prd.entity.js';
import type { Task } from '../entities/task.entity.js';

export interface TaskResponse extends Task {
  /** 어느 요청의 결정인지예요. */
  label: string;
  /** 무엇을 결정하는지예요. */
  topic: string;
  /** 기다리는 동안 누가 몇 명 더 필요한지예요. 끝났으면 비어 있어요. */
  needs: NeedProgress[];
  /** 내가 결정할 차례인지예요. */
  mine: boolean;
  /** 지금 내가 결정할 수 없는 까닭이에요. */
  blocked?: string;
  /** 기다리는 동안 보고 결정할 PRD예요. */
  prd?: Prd;
  /** 에이전트가 이야기를 PRD에 옮기는 동안 무엇을 하고 있는지예요. */
  doing?: string;
}

export interface NeedProgress {
  label: string;
  count: number;
  done: number;
}

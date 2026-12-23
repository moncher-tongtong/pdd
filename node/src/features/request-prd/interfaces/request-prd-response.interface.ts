import type { Prd, PrdState } from '../entities/request-prd.entity.js';

export interface RequestPrdResponse {
  state: PrdState;
  /** 옮겨 적고 있으면 적기 시작한 때예요. 1970년부터 센 초예요. */
  writingSince?: number;
  /** 옮겨 적지 못한 까닭이에요. */
  problem?: string;
  /** 마지막으로 적은 것이에요. 다시 적는 동안에도 내놓아요. */
  prd?: Prd;
  /** 내놓은 PRD를 가리켜요. 내용이 바뀌면 달라져요. */
  version?: number;
  /** 지금 내가 바로 고칠 수 없는 까닭이에요. */
  locked?: string;
  /** 만들기 전에 정해야 하는 것이에요. */
  left: string[];
}

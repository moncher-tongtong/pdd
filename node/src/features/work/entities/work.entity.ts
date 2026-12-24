import type { WORK_KINDS } from '../constants/work.constant.js';

export type WorkKind = (typeof WORK_KINDS)[number];

/** 사람을 기다리지 않고 지금 돌고 있는 일이에요. */
export interface Work {
  kind: WorkKind;
  /** 아이디어나 요청의 id예요. 요청은 나온 아이디어와 id가 같아요. */
  id: string;
  label: string;
  /** 무엇을 하고 있는지 사람에게 하는 말이에요. */
  doing: string;
  /** 1970년부터 센 초예요. 차례를 기다리는 일은 아직 시작하지 않아서 없어요. */
  startedAt?: number;
}

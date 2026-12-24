import type { NOTICE_KINDS } from '../constants/notice.constant.js';

export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** 에이전트가 멈추고 나를 기다리게 된 일이에요. */
export interface Notice {
  kind: NoticeKind;
  requestId: string;
  /** `task`일 때 내가 할 결정이에요. */
  taskId?: string;
  title: string;
  body: string;
  /** 그 일이 일어난 때예요. 1970년부터 센 초예요. */
  at: number;
}

/** 프로젝트 하나에서 나를 기다리는 것이에요. */
export interface Waiting {
  /** 내가 결정할 차례인 것의 수예요. */
  count: number;
  notices: Notice[];
}

import type { NOTICE_KINDS } from '../constants/notice.constant.js';

export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** 에이전트가 멈추고 사람을 기다리게 된 일이에요. */
export interface Notice {
  /** 같은 일이면 다시 물어도 같아요. 화면이 이것으로 이미 알린 것을 가려요. */
  id: string;
  kind: NoticeKind;
  requestId: string;
  /** 요청의 이름이에요. */
  label: string;
}

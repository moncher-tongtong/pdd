import type { SESSION_STATES } from '../constants/account.constant.js';

export type SessionState = (typeof SESSION_STATES)[number];

/** 계정을 만들 때 적는 것이에요. */
export interface AccountForm {
  name: string;
  email: string;
  password: string;
  /** 초대받은 사람이 적는 코드예요. 첫 계정은 없이 만들어요. */
  invite?: string;
}

/** 로그인이나 초대처럼 정해진 때까지 한 사람을 대신하는 표예요. 원문은 남기지 않고 해시만 둬요. */
export interface Pass {
  hash: string;
  member: string;
  /** 1970년부터 센 초예요. */
  expiresAt: number;
}

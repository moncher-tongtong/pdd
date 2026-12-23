import type { SessionState } from '../entities/account.entity.js';

export interface SessionResponse {
  state: SessionState;
  /** 서버가 맡은 앱 저장소의 폴더 이름이에요. 로그인하기 전에도 어디에 들어가는지 보여 줘요. */
  project: string;
  /** 로그인한 사람이에요. */
  name?: string;
  email?: string;
}

export interface InviteResponse {
  /** 한 번만 보여 줘요. */
  code: string;
  /** 1970년부터 센 초예요. */
  expiresAt: number;
}

/** 로그인하고 받은 것이에요. `token`은 쿠키에만 담아요. */
export interface SignedIn {
  token: string;
  session: SessionResponse;
}

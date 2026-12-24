import type { Person } from '../entities/account.entity.js';

export interface SessionResponse {
  /** 로그인한 사람이에요. 로그인하지 않았으면 없어요. */
  me?: Required<Person>;
}

/** 그 사람이 로그인한 적이 있는지예요. */
export interface AccountResponse {
  opened: boolean;
  /** 아직 쓰지 않은 초대 코드를 쓸 수 있는 때예요. 1970년부터 센 초예요. */
  invitedUntil?: number;
  /** 이 사람에게 초대 코드를 만들어 줄 수 없는 까닭이에요. */
  blocked?: string;
  /** 운영자가 멈춰서 로그인하지 못하는 사람인지예요. */
  suspended?: boolean;
}

export interface InviteResponse {
  /** 한 번만 보여 줘요. */
  code: string;
  /** 1970년부터 센 초예요. */
  expiresAt: number;
}

export interface AcceptanceResponse {
  /** 들어간 프로젝트예요. 여럿이면 보관하지 않은 것부터 고르고, 워크스페이스에만 들어갔으면 없어요. */
  project?: string;
}

/** 로그인하고 받은 것이에요. `token`은 쿠키에만 담아요. */
export interface SignedIn {
  token: string;
  session: SessionResponse;
}

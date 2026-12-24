import type { SessionState } from '../entities/account.entity.js';

export interface SessionResponse {
  state: SessionState;
  /** 서버가 떠 있는 컴퓨터의 이름이에요. 로그인하기 전에도 어디에 들어가는지 보여 줘요. */
  server: string;
  /** 로그인한 사람의 id예요. 이름과 이메일은 바뀔 수 있어서, 돌아온 사람이 같은 사람인지는 이것으로 봐요. */
  member?: string;
  name?: string;
  email?: string;
}

/** 그 사람이 계정을 만들었는지예요. */
export interface AccountResponse {
  opened: boolean;
  /** 아직 쓰지 않은 초대 코드를 쓸 수 있는 때예요. 1970년부터 센 초예요. */
  invitedUntil?: number;
  /** 이 사람에게 초대 코드를 만들어 줄 수 없는 까닭이에요. */
  blocked?: string;
}

export interface InviteResponse {
  /** 한 번만 보여 줘요. */
  code: string;
  /** 1970년부터 센 초예요. */
  expiresAt: number;
}

export interface AcceptanceResponse {
  /** 들어간 프로젝트예요. 여럿이면 처음 것이고, 워크스페이스에만 들어갔으면 없어요. */
  project?: string;
}

/** 로그인하고 받은 것이에요. `token`은 쿠키에만 담아요. */
export interface SignedIn {
  token: string;
  session: SessionResponse;
}

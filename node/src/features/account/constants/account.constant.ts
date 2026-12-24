import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

/** 서버를 띄운 사람의 id예요. 조직과 모든 워크스페이스의 관리자예요. */
export const OWNER = 'owner';

/**
 * - `new`: 서버를 띄운 사람이 아직 계정을 만들지 않았어요. 그 컴퓨터에서는 로그인하지 않고 써요.
 * - `signed-out`: 로그인해야 쓸 수 있어요.
 * - `signed-in`: 로그인했어요.
 */
export const SESSION_STATES = ['new', 'signed-out', 'signed-in'] as const;

const DAY = 24 * 60 * 60;
export const SESSION_SECONDS = 90 * DAY;
export const INVITE_SECONDS = 7 * DAY;
export const PASSWORD_LENGTH = 8;

/** 한 계정의 비밀번호를 이만큼 이어서 틀리면 `LOCKED_SECONDS`에 한 번만 받아요. */
export const MISSES = 5;
/** 한 컴퓨터에서 어느 계정이나 초대 코드든 이만큼 이어서 틀렸을 때예요. 공유기 뒤의 여럿이 한 주소를 써서 더 너그러워요. */
export const ADDRESS_MISSES = 20;
export const LOCKED_SECONDS = 60;
/** 틀린 지 이만큼 지나면 잊어요. */
export const FORGOTTEN_SECONDS = DAY;

export const ACCOUNT_SPECS: Specs = {
  account: { name: text, email: text, password: text, invite: { type: 'text' } },
  login: { email: text, password: text },
  password: { current: text, next: text },
  person: { name: text, email: text },
  code: { code: text },
};

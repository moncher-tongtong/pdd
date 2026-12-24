import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

/** 서버를 띄운 사람의 id예요. 처음 로그인한 사람이 이 자리를 맡아요. 조직과 모든 워크스페이스의 관리자예요. */
export const OWNER = 'owner';

export const SESSION_COOKIE = 'pdd_session';
/** GitHub에 다녀오는 동안만 둬요. */
export const SIGN_IN_COOKIE = 'pdd_sign_in';

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;
export const SESSION_SECONDS = 90 * DAY;
export const INVITE_SECONDS = 7 * DAY;
/** GitHub에서 로그인하는 동안 기다리는 만큼이에요. */
export const SIGN_IN_SECONDS = 10 * MINUTE;
/** 앱이 받은 코드를 로그인으로 바꿀 때까지예요. */
export const CODE_SECONDS = 2 * MINUTE;

export const ACCOUNT_SPECS: Specs = {
  signIn: { code: text, verifier: text },
  person: { name: text },
  code: { code: text },
};

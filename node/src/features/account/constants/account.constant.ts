import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

/**
 * - `new`: 아직 아무도 계정을 만들지 않았어요. 서버를 띄운 컴퓨터에서는 로그인하지 않고 써요.
 * - `signed-out`: 로그인해야 쓸 수 있어요.
 * - `signed-in`: 로그인했어요.
 */
export const SESSION_STATES = ['new', 'signed-out', 'signed-in'] as const;

const DAY = 24 * 60 * 60;
export const SESSION_SECONDS = 90 * DAY;
export const INVITE_SECONDS = 7 * DAY;
export const PASSWORD_LENGTH = 8;

/** 이만큼 이어서 틀리면 잠깐 받지 않아요. */
export const MISSES = 5;
export const LOCKED_SECONDS = 60;

export const ACCOUNT_SPECS: Specs = {
  account: { name: text, email: text, password: text, invite: { type: 'text' } },
  login: { email: text, password: text },
  password: { current: text, next: text },
};

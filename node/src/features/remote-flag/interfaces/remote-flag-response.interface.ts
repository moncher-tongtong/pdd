import type { FLAG_STATES } from '../constants/remote-flag.constant.js';

export type FlagState = (typeof FLAG_STATES)[number];

/** 코드에 있는 플래그를 원격 설정에서 읽은 값이에요. 키는 원격에서 쓰는 키예요. */
export interface FlagsResponse {
  flags: { key: string; state: FlagState }[];
  /** 원격에는 있지만 코드에서 쓰지 않는 플래그예요. 거둘 때가 된 것일 수 있어요. */
  stale: string[];
  /** 원격을 잇지 않았거나 읽지 못한 까닭이에요. */
  notes: string[];
}

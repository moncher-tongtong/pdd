import type { REMOTE_FLAG_STATES } from '../constants/remote-flag.constant.js';

export type RemoteFlagState = (typeof REMOTE_FLAG_STATES)[number];

/**
 * 원격 설정에서 플래그 값을 읽어요. 앱이 쓰는 원격 설정마다 구현을 하나씩 둬요.
 *
 * 원격에 있는 키를 모두 돌려줘요. 코드에 없는 키도 돌려줘야 거둘 플래그를 찾을 수 있어요.
 * 원격을 잇지 않았으면 `undefined`예요.
 */
export abstract class FlagSource {
  abstract read(): Promise<Record<string, RemoteFlagState> | undefined>;
}

import type { AgentOffer } from '../../features/agent/interfaces/agents.interface.js';
import { blocked } from './blocked.js';

const DEFAULTS_ONLY = { efforts: [], models: [] };

/** `status`와 `reasons`는 `blocked`가 받는 것이에요. `list`는 로그인한 계정으로 고를 수 있는 모델을 물어요. */
export async function offered(
  status: string[],
  reasons: { missing: string; signedOut: string },
  list: () => Promise<Omit<AgentOffer, 'blocked'>>,
): Promise<AgentOffer> {
  const reason = await blocked(status, reasons);
  if (reason) return { blocked: reason, ...DEFAULTS_ONLY };
  // 모델을 알려 주지 않는 옛 버전도 기본 모델로는 일할 수 있어요.
  return list().catch(() => DEFAULTS_ONLY);
}

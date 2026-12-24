import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

/**
 * 워크스페이스에서 무엇인지예요.
 *
 * - `manager`: 이름과 사람을 정하고, 모든 프로젝트에 관리자로 들어가요.
 * - `member`: 열린 프로젝트를 보고 들어가요.
 * - `guest`: 초대받은 프로젝트만 봐요.
 */
export const RANKS = ['manager', 'member', 'guest'] as const;

export const MEMBERSHIP_SPECS: Specs = {
  workspace: { name: text },
  newWorkspace: { name: text, organization: { type: 'text' } },
  newcomer: { name: text },
  seat: { manages: { type: 'boolean', required: true } },
};

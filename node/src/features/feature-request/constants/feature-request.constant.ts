import { id, text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

/** 요청이 차례로 지나는 단계예요. */
export const STEPS = ['implement', 'check', 'screen', 'approve', 'deploy'] as const;

export const STATUSES = ['queued', 'running', 'waiting', 'failed', 'done'] as const;

export const CHANGE_KINDS = ['feature', 'part', 'rule'] as const;

export const CHANGE_SIGNS = ['added', 'changed', 'removed'] as const;

/** QA에서 걸린 요청을 사람에게 묻지 않고 구현으로 되돌리는 횟수예요. */
export const MAX_REWORKS = 2;

export const FEATURE_PROPOSAL_SPECS: Specs = {
  proposal: {
    product: id,
    label: text,
    can: text,
    hypothesis: text,
    rules: { type: 'texts', required: true },
    event: { type: 'text' },
  },
};

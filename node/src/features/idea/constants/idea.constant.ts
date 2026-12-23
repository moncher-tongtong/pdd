import { id, text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';
import { PRD_STAGES } from '../../task/constants/task.constant.js';

/**
 * - `writing`: 에이전트가 아이디어를 정리하고 있어요.
 * - `stale`: 정리하지 못했어요. 다시 정리해야 해요.
 * - `ready`: 정리했어요.
 */
export const SUMMARY_STATES = ['writing', 'stale', 'ready'] as const;

/** `gathering`은 컨펌하기 전에 의견을 모으는 때예요. 컨펌하면 PRD의 단계를 따라가요. */
export const IDEA_STAGES = ['gathering', ...PRD_STAGES] as const;

/** 아이디어를 붙일 수 있는 맵의 자리예요. */
export const PLACE_KINDS = ['line', 'product', 'feature'] as const;

const edit: Specs[string] = { label: text, body: text, figma: { type: 'text' } };

export const IDEA_SPECS: Specs = {
  edit,
  proposal: { ...edit, place: { type: 'object', of: 'place' } },
  place: { kind: { type: 'choice', choices: PLACE_KINDS, required: true }, id },
  opinion: { text },
  summary: {
    problem: { type: 'text' },
    proposal: text,
    effect: { type: 'text' },
  },
};

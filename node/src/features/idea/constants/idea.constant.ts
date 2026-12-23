import { id, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';

/**
 * - `writing`: 에이전트가 모인 의견을 정리하고 있어요.
 * - `stale`: 마지막 의견까지 정리하지 못했어요. 다시 정리해야 해요.
 * - `ready`: 모인 의견을 모두 정리했어요.
 */
export const SUMMARY_STATES = ['writing', 'stale', 'ready'] as const;

/**
 * - `gathering`: 의견을 모으고 있어요. 아직 컨펌하지 않았어요.
 * - `drafting`: 컨펌해서 PRD를 쓰고 있어요.
 * - `deciding`: PRD를 다 써서 참여자의 확정을 기다려요.
 * - `settled`: 참여자가 모두 PRD를 확정했어요.
 */
export const IDEA_STAGES = ['gathering', 'drafting', 'deciding', 'settled'] as const;

/** 아이디어를 붙일 수 있는 맵의 자리예요. */
export const PLACE_KINDS = ['line', 'product', 'feature'] as const;

const texts: Field = { type: 'texts', low: 0, required: true };

export const IDEA_SPECS: Specs = {
  proposal: { label: text, body: text, figma: { type: 'text' }, place: { type: 'object', of: 'place' } },
  place: { kind: { type: 'choice', choices: PLACE_KINDS, required: true }, id },
  opinion: { text },
  confirmation: { deployNow: { type: 'boolean', required: true } },
  summary: {
    problem: { type: 'text' },
    proposal: text,
    effect: { type: 'text' },
    agreed: texts,
    open: texts,
  },
};

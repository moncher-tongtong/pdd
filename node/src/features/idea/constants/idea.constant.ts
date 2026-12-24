import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';
import { PLACE_SPEC } from '../../product-definition/constants/product-definition.constant.js';
import { PRD_STAGES } from '../../task/constants/task.constant.js';

/**
 * - `writing`: 에이전트가 아이디어를 정리하고 있어요.
 * - `stale`: 정리하지 못했어요. 다시 정리해야 해요.
 * - `ready`: 정리했어요.
 */
/** `choose`는 PRD로 넘길 의견을 고르는 일이에요. */
export const IDEA_ACTIONS = [
  'confirm',
  'opine',
  'choose',
  'summarize',
  'join',
  'leave',
  'edit',
  'remove',
] as const;

/** `gathering`은 컨펌하기 전에 의견을 모으는 때예요. 컨펌하면 PRD의 단계를 따라가요. */
export const IDEA_STAGES = ['gathering', ...PRD_STAGES] as const;

/** 화면에 보이는 단계의 이름이에요. */
export const STAGE_LABELS: Record<(typeof IDEA_STAGES)[number], string> = {
  gathering: '논의 중',
  drafting: 'PRD 작성 중',
  deciding: '확정 대기',
  settled: '확정',
};

const edit: Specs[string] = { label: text, body: text, figma: { type: 'figma' } };

export const IDEA_SPECS: Specs = {
  edit,
  proposal: { ...edit, place: { type: 'object', of: 'place' } },
  place: PLACE_SPEC,
  opinion: { text },
  summary: {
    problem: { type: 'text' },
    proposal: text,
    effect: { type: 'text' },
  },
};

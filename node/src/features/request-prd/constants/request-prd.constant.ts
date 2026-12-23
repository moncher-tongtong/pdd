import { TREE_SPECS } from '../../product-definition/constants/product-definition.constant.js';
import { id, list, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';

/** 규칙을 확인하는 방법이에요. `test`는 테스트로, `screen`은 스크린샷으로 봐요. */
export const RULE_CHECKS = ['test', 'screen'] as const;

/**
 * - `new`: 아직 적은 것이 없어요.
 * - `writing`: 대화에서 정한 것을 옮겨 적고 있어요.
 * - `stopped`: 옮겨 적지 못해서 다시 적어야 해요.
 * - `open`: 아직 정할 것이 남아 있어요.
 * - `settled`: 다 정해서 만들 수 있어요.
 */
export const PRD_STATES = ['new', 'writing', 'stopped', 'open', 'settled'] as const;

const texts: Field = { type: 'texts', low: 0, required: true };

/** 사람이 화면에서 바로 고칠 수 있는 칸이에요. */
const written: Specs[string] = {
  can: { type: 'text' },
  hypothesis: { type: 'text' },
  screens: list('screen', 0, true),
  excluded: texts,
  events: texts,
  uncounted: { type: 'text' },
  decided: list('decision', 0, true),
  open: texts,
};
const promise: Specs[string] = { text, check: { type: 'choice', choices: RULE_CHECKS, required: true } };

export const PRD_SPECS: Specs = {
  prd: {
    line: { type: 'object', of: 'line' },
    product: { type: 'object', of: 'product' },
    ...written,
    rules: list('rule', 0, true),
    asks: list('ask', 0, true),
  },
  edit: { version: { type: 'number', required: true }, ...written, rules: list('editedRule', 0, true) },
  editedRule: { id: { type: 'id' }, ...promise },
  line: TREE_SPECS.line,
  product: { id, label: text, problem: text },
  rule: { id, ...promise },
  screen: { label: text, place: text, states: texts },
  decision: { question: text, answer: text },
  /** 답은 역할이 정하고 서버가 붙여서 에이전트가 적는 모양에는 없어요. */
  ask: { id, topic: id, question: text, why: text, suggestion: text },
};

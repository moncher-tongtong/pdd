import { id, list, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';

/** 제품 정의에서 맵까지 그대로 가는 부분이에요. 맵 모델의 모양을 적을 때도 이것을 써요. */
export const TREE_FIELDS: Record<string, Field> = {
  title: text,
  lines: list('line', 0, true),
  products: list('product', 0, true),
  features: list('feature', 0, true),
  rules: list('rule'),
  decisions: list('decision'),
};

export const TREE_SPECS: Specs = {
  line: { id, label: text, goal: text },
  product: { id, line: id, label: text, problem: text },
  feature: { id, product: id, label: text, can: text, hypothesis: text },
  rule: { id, text, targets: { type: 'ids', required: true }, tests: { type: 'tests' } },
  decision: {
    id: { type: 'number', required: true },
    label: text,
    text,
    targets: { type: 'ids', required: true },
  },
};

/** 사람이 적는 제품 정의의 모양이에요. */
export const PRODUCT_DEFINITION_SPECS: Specs = {
  ...TREE_SPECS,
  definition: { ...TREE_FIELDS, nodes: list('description', 0, true), links: list('wording', 0, true) },
  description: {
    id,
    code: text,
    label: text,
    summary: text,
    feature: { type: 'id' },
    details: { type: 'texts' },
  },
  wording: { from: id, to: id, label: { type: 'text' }, when: { type: 'text' } },
};

export const PLACE_KINDS = ['line', 'product', 'feature'] as const;

export const PLACE_SPEC: Specs[string] = {
  kind: { type: 'choice', choices: PLACE_KINDS, required: true },
  id,
};

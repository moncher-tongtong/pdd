import { id, list, text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';
import { TREE_FIELDS, TREE_SPECS } from '../../product-definition/constants/product-definition.constant.js';
import { LINK_KINDS, NODE_KINDS } from '../../code-structure/constants/code-structure.constant.js';

export const BOND_KINDS = ['flow', 'data'] as const;
export const STATES = ['fail', 'unknown', 'none', 'pass'] as const;

/** 구조에 제품 정의를 입힌 모델의 모양이에요. */
export const PRODUCT_MAP_MODEL_SPECS: Specs = {
  ...TREE_SPECS,
  model: { ...TREE_FIELDS, nodes: list('node', 1, true), links: list('link', 0, true) },
  node: {
    id,
    kind: { type: 'choice', required: true, choices: NODE_KINDS },
    label: text,
    summary: text,
    feature: { type: 'id' },
    parent: { type: 'id' },
    details: { type: 'texts' },
    flags: { type: 'texts' },
    events: { type: 'texts' },
  },
  link: {
    from: id,
    to: id,
    kind: { type: 'choice', required: true, choices: LINK_KINDS },
    label: text,
    when: { type: 'text' },
  },
};

import { id, list, text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';
import { TREE_FIELDS, TREE_SPECS } from '../../product-definition/constants/product-definition.constant.js';
import { LINK_KINDS, NODE_KINDS } from '../../code-structure/constants/code-structure.constant.js';

export const BOND_KINDS = ['flow', 'data'] as const;

/**
 * 규칙과 기능의 상태예요. 급한 것부터 적어서 기능은 규칙 가운데 가장 앞의 것을 따라요.
 *
 * - `none`: 확인하는 테스트가 없어요.
 * - `screen`: 테스트 대신 사람이 화면을 보고 확인하기로 한 규칙이에요. 맨 뒤에 있어서 기능의 상태를 끌어내리지 않아요.
 */
export const STATES = ['fail', 'unknown', 'none', 'pass', 'screen'] as const;

/** 맵을 펼치는 깊이예요. 얕은 것부터 적어요. */
export const LEVELS = ['line', 'product', 'feature'] as const;

export const NODE_SORTS = [...LEVELS, ...NODE_KINDS] as const;

/** 모든 노드가 같은 크기를 써요. */
export const NODE_SIZE = { width: 200, height: 64 };

/** 노드의 윗변에서 선이 드나드는 자리까지의 거리예요. 종류가 다르면 같은 자리에서 겹치지 않아요. */
export const PORTS = { flow: 22, navigate: 22, trigger: 32, data: 42 };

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

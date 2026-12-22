import type { ProductDefinition } from '../../product-definition/entities/product-definition.entity.js';
import type { LinkKind, NodeKind } from '../../code-structure/entities/code-structure.entity.js';
import type { BOND_KINDS, STATES } from '../constants/product-map.constant.js';

export type BondKind = (typeof BOND_KINDS)[number];
export type State = (typeof STATES)[number];

export interface Node {
  id: string;
  kind: NodeKind;
  label: string;
  summary: string;
  feature?: string;
  parent?: string;
  details?: string[];
  flags?: string[];
  events?: string[];
}

export interface Link {
  from: string;
  to: string;
  kind: LinkKind;
  label: string;
  when?: string;
}

/** 구조에 제품 정의를 입힌 것이에요. */
export interface Model extends Omit<ProductDefinition, 'nodes' | 'links'> {
  nodes: Node[];
  links: Link[];
}

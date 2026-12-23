import type { BondKind, LinkKind, NodeSort } from './types';

/** 노드의 머리 높이와 안쪽 틈이에요. */
export const NODE = { head: 26, pad: 12 };

/** 우리가 만들지 않은 것은 점선으로 둘러요. */
export const NODES: Record<NodeSort, { frame: 'solid' | 'dashed' }> = {
  line: { frame: 'solid' },
  product: { frame: 'solid' },
  feature: { frame: 'solid' },
  entry: { frame: 'solid' },
  screen: { frame: 'solid' },
  overlay: { frame: 'solid' },
  element: { frame: 'solid' },
  process: { frame: 'solid' },
  store: { frame: 'solid' },
  external: { frame: 'dashed' },
};

export type LinkSort = BondKind | LinkKind;

interface LinkSpec {
  label: string;
  line: 'solid' | 'dashed' | 'dotted';
  head: 'filled' | 'open';
}

export const LINKS: Record<LinkSort, LinkSpec> = {
  flow: { label: '흐름', line: 'solid', head: 'filled' },
  navigate: { label: '이동', line: 'solid', head: 'filled' },
  trigger: { label: '호출', line: 'dotted', head: 'filled' },
  data: { label: '데이터', line: 'dashed', head: 'open' },
};

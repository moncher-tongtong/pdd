import type { BondKind, LinkKind, NodeKind } from './types';

export const LEVELS = ['line', 'product', 'feature'] as const;
export type Level = (typeof LEVELS)[number];

/** 노드가 나타내는 것이에요. 노드의 머리에 이 이름을 그대로 적어요. */
export type NodeSort = Level | NodeKind;

/** 모든 노드가 같은 크기와 틀을 써요. */
export const NODE = { width: 200, height: 64, head: 26, pad: 12 };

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
  /** 노드의 윗변에서 선이 드나드는 자리까지의 거리예요. 종류가 다르면 같은 자리에서 겹치지 않아요. */
  port: number;
}

export const LINKS: Record<LinkSort, LinkSpec> = {
  flow: { label: '흐름', line: 'solid', head: 'filled', port: 22 },
  navigate: { label: '이동', line: 'solid', head: 'filled', port: 22 },
  trigger: { label: '호출', line: 'dotted', head: 'filled', port: 32 },
  data: { label: '데이터', line: 'dashed', head: 'open', port: 42 },
};

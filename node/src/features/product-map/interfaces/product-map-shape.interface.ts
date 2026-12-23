import type { LinkKind } from '../../code-structure/entities/code-structure.entity.js';
import type { LEVELS, NODE_SORTS } from '../constants/product-map.constant.js';
import type { BondKind, State } from '../entities/product-map-model.entity.js';

export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  width: number;
  height: number;
}

export type Level = (typeof LEVELS)[number];

/** 노드가 나타내는 것이에요. */
export type NodeSort = (typeof NODE_SORTS)[number];

/** 맵에 놓이는 것 하나예요. */
export interface CardView extends Rect {
  key: string;
  label: string;
  sort: NodeSort;
  /** 접힌 묶음에 무엇이 몇 개 들었는지예요. 없으면 비어 있어요. */
  note: string;
  state?: State;
  /** 플래그로 끌 수 있는지예요. */
  switch: boolean;
}

export interface BondLine {
  /** 이 선으로 모인 `bonds`의 번호예요. */
  indices: number[];
  from: string;
  to: string;
  kind: BondKind;
  points: Point[];
  /** 결합에 규칙이 걸려 있으면 그 규칙의 상태예요. */
  state?: State;
  /** 선의 이름을 적을 자리예요. 적을 틈이 없으면 비워요. */
  tag?: Rect;
}

/** 한 깊이의 맵을 그릴 자리예요. 클라이언트는 이것을 받아 그리기만 해요. */
export interface MapShape {
  bounds: Rect;
  /** 펼친 묶음이에요. head는 묶음의 이름을 적을 자리예요. */
  boxes: { card: CardView; head: Rect }[];
  /** above는 노드를 감싼 상자를 바깥 것부터 적은 거예요. */
  nodes: { card: CardView; above: string[] }[];
  bonds: BondLine[];
}

/** 기능을 열었을 때 구성요소를 가지로 그릴 자리예요. */
export interface TreeShape {
  bounds: Rect;
  /** 첫 노드는 가지의 뿌리인 기능이에요. */
  nodes: CardView[];
  /** 부모에서 자식으로 가는 선이에요. key는 자식이에요. */
  branches: { key: string; points: Point[] }[];
  links: { from: string; to: string; kind: LinkKind; points: Point[] }[];
}

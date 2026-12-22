import type { LINK_KINDS, NODE_KINDS } from '../constants/code-structure.constant.js';

export type NodeKind = (typeof NODE_KINDS)[number];
export type LinkKind = (typeof LINK_KINDS)[number];

/** 스캐너가 코드에서 읽어 보내는 구조예요. 서버는 코드를 읽지 않고 이 모양만 받아요. */
export interface CodeStructure {
  nodes: FoundNode[];
  links: FoundLink[];
  tests: string[];
  results?: Results;
  /** 코드의 `Flag` enum에 적힌 원격 플래그예요. */
  flags?: Signal[];
  /** 코드의 `Event` enum에 적힌 이벤트예요. */
  events?: Signal[];
}

export interface FoundNode {
  anchor: string;
  kind: NodeKind;
  name: string;
  parent?: string;
  flags?: string[];
  events?: string[];
}

export interface FoundLink {
  from: string;
  to: string;
  kind: LinkKind;
  when?: string;
}

/** 원격 플래그나 이벤트 하나예요. 이름은 코드에서 부르는 이름이고 키는 원격에서 쓰는 이름이에요. */
export interface Signal {
  name: string;
  key: string;
  uses: Place[];
}

export interface Place {
  file: string;
  line: number;
}

export interface Results {
  ranAt: number;
  outcomes: Record<string, string>;
}

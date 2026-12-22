import type { BondKind } from './product-map-model.entity.js';

export interface Basis {
  from: string;
  to: string;
  label: string;
  when?: string;
}

/** 두 맵 노드 사이의 결합이에요. basis는 이 결합을 만든 구성요소 사이의 연결이에요. */
export interface Bond {
  source: string;
  target: string;
  kind: BondKind;
  basis: Basis[];
  rules: string[];
}

/** 구성요소를 기능과 바깥 노드로 묶고 그 사이의 결합을 뽑은 맵이에요. */
export interface FeatureMap {
  areas: Map<string, string>;
  bonds: Bond[];
  depends: Map<string, string[]>;
  core: Set<string>;
  switches: Map<string, string[]>;
  withdraws: Map<string, string[]>;
  rules: Map<string, string[]>;
  problems: string[];
}

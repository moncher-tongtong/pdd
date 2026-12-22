import type {
  Decision,
  Feature,
  Line,
  Product,
} from '../../product-definition/entities/product-definition.entity.js';
import type { Basis } from '../entities/feature-map.entity.js';
import type { BondKind, Link, Node, State } from '../entities/product-map-model.entity.js';
import type { Signal } from '../../code-structure/entities/code-structure.entity.js';

/** 클라이언트가 그리는 맵이에요. 서버가 계산을 끝낸 것이라 클라이언트는 그리기만 해요. */
export interface ProductMap {
  title: string;
  /** 테스트를 돌린 때예요. 1970년부터 센 초예요. */
  ranAt?: number;
  lines: Line[];
  products: (Product & { flags: string[] })[];
  features: (Feature & { state: State; flags: string[]; events: string[]; rules: string[] })[];
  outside: { id: string; label: string; summary: string; rules: string[] }[];
  parts: (Node & { area: string })[];
  links: Link[];
  bonds: { from: string; to: string; kind: BondKind; basis: Basis[]; rules: string[] }[];
  rules: { id: string; text: string; targets: string[]; state: State }[];
  decisions: Decision[];
  flags: SignalView[];
  events: SignalView[];
}

/** 원격 플래그나 이벤트를 코드에서 쓴 곳과 그 곳이 놓인 기능이에요. 원격의 값은 싣지 않아요. */
export interface SignalView extends Signal {
  features: string[];
}

export interface ProductMapResponse {
  /** 코드와 맵이 맞지 않는 곳이에요. 하나라도 있으면 검사는 실패예요. */
  problems: string[];
  /** 그릴 수 없을 만큼 틀렸으면 없어요. */
  map?: ProductMap;
}

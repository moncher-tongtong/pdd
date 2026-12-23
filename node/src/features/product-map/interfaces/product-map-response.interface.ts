import type {
  Decision,
  Feature,
  Line,
  NamedPlace,
  Product,
} from '../../product-definition/entities/product-definition.entity.js';
import type { Basis } from '../entities/feature-map.entity.js';
import type { BondKind, Link, Node, State } from '../entities/product-map-model.entity.js';
import type { Level, MapShape, TreeShape } from './product-map-shape.interface.js';
import type { Signal } from '../../code-structure/entities/code-structure.entity.js';

/** 맵에 든 것이에요. 어디에 그릴지는 아직 정하지 않았어요. */
export interface ProductMapContent {
  title: string;
  /** 테스트를 돌린 때예요. 1970년부터 센 초예요. */
  ranAt?: number;
  lines: Line[];
  products: (Product & { state: State; flags: string[] })[];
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

/** 클라이언트가 그리는 맵이에요. 그릴 자리까지 서버가 정해서 클라이언트는 그리기만 해요. */
export interface ProductMap extends Omit<ProductMapContent, 'features'> {
  features: (ProductMapContent['features'][number] & { tree: TreeShape })[];
  /** 처음 펼쳐 보일 깊이예요. */
  opened: Level;
  shapes: Record<Level, MapShape>;
  /** 목록으로 볼 때의 기능이에요. 급한 상태부터예요. */
  roster: RosterGroup[];
}

export interface RosterGroup {
  state: State;
  features: RosterFeature[];
}

export interface RosterFeature {
  id: string;
  label: string;
  /** 할 수 있는 일이에요. 실패했으면 깨진 규칙이에요. */
  text: string;
  product: { id: string; label: string };
  flags: string[];
  ruleCount: number;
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
  /** 아이디어나 작업을 붙일 수 있는 자리예요. 맵이 없으면 없어요. */
  places?: NamedPlace[];
}

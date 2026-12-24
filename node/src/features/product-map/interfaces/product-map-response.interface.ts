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

/** 맵에 든 것이에요. 서로 id로만 가리키고, 어디에 그릴지는 아직 정하지 않았어요. */
export interface ProductMapContent {
  lines: Line[];
  products: (Product & { state: State; flags: string[] })[];
  features: (Feature & { state: State; flags: string[]; rules: string[] })[];
  outside: { id: string; label: string; summary: string; rules: string[] }[];
  parts: (Node & { area: string })[];
  links: Link[];
  bonds: { from: string; to: string; kind: BondKind; basis: Basis[]; rules: string[] }[];
  rules: { id: string; text: string; targets: string[]; state: State }[];
}

/** 클라이언트가 그리는 맵이에요. 그릴 자리와 고른 것마다 보여 줄 것까지 서버가 정해서 클라이언트는 그리기만 해요. */
export interface ProductMap extends MapDetails {
  title: string;
  /** 테스트를 돌린 때예요. 1970년부터 센 초예요. */
  ranAt?: number;
  lines: LineView[];
  featureCount: number;
  /** 처음 펼쳐 보일 깊이예요. */
  opened: Level;
  shapes: Record<Level, MapShape>;
  /** 목록으로 볼 때의 기능이에요. 급한 상태부터예요. */
  roster: RosterGroup[];
}

/** 맵에서 고르면 보여 줄 것이에요. 규칙과 이름을 모두 이어 놓아서 id로 하나만 찾으면 돼요. */
export interface MapDetails {
  products: ProductView[];
  features: FeatureView[];
  outside: OutsideView[];
  bonds: BondView[];
}

export interface LineView extends Line {
  products: { id: string; label: string; state: State; featureCount: number }[];
}

export interface ProductView extends Omit<Product, 'line'> {
  line: Pick<Line, 'label' | 'goal'>;
  /** 제품의 기능을 모두 거두는 원격 플래그예요. */
  flags: string[];
}

export interface FeatureView extends Omit<Feature, 'product'>, Connections {
  /** 제품군부터 이어 적은 제품의 이름이에요. */
  productLabel: string;
  state: State;
  /** 이 기능을 거두는 원격 플래그예요. */
  flags: string[];
  rules: RuleView[];
  /** 이 기능의 코드가 읽는 원격 플래그예요. */
  usedFlags: Signal[];
  /** 이 기능의 코드가 남기는 이벤트예요. */
  events: Signal[];
  parts: PartView[];
  tree: TreeShape;
}

export interface OutsideView extends Connections {
  id: string;
  label: string;
  summary: string;
  rules: RuleView[];
}

export interface PartView extends Pick<Node, 'id' | 'kind' | 'label' | 'summary' | 'details' | 'flags'> {
  rules: RuleView[];
  decisions: Pick<Decision, 'id' | 'label'>[];
}

export interface RuleView {
  id: string;
  text: string;
  state: State;
}

/** 이 노드로 들어오거나 나가는 결합이에요. */
export interface Connections {
  incoming: Connection[];
  outgoing: Connection[];
}

/** 결합의 건너편이에요. */
export interface Connection extends BondEnd {
  kind: BondKind;
}

export interface BondEnd {
  id: string;
  label: string;
}

export interface BondView {
  from: BondEnd;
  to: BondEnd;
  kind: BondKind;
  /** 이 결합을 만든 구성요소 사이의 연결이에요. 화면 안의 요소는 화면의 이름을 앞에 붙여 적어요. 이름은 겹칠 수 있어서 id를 따로 둬요. */
  basis: { id: string; from: string; to: string }[];
  rules: RuleView[];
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

export interface ProductMapResponse {
  /** 코드와 맵이 맞지 않는 곳이에요. 하나라도 있으면 검사는 실패예요. */
  problems: string[];
  /** 그릴 수 없을 만큼 틀렸으면 없어요. */
  map?: ProductMap;
  /** 아이디어나 작업을 붙일 수 있는 자리예요. 맵이 없으면 없어요. */
  places?: NamedPlace[];
}

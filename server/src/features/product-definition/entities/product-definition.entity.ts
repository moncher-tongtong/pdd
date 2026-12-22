export interface Line {
  id: string;
  label: string;
  goal: string;
}

export interface Product {
  id: string;
  line: string;
  label: string;
  problem: string;
}

export interface Feature {
  id: string;
  product: string;
  label: string;
  can: string;
  hypothesis: string;
}

export interface Rule {
  id: string;
  text: string;
  targets: string[];
  tests?: string[];
}

export interface Decision {
  id: number;
  label: string;
  text: string;
  targets: string[];
}

/** 사람이 적는 제품 정의예요. 앱 저장소의 `product/map.json`이 이 모양이에요. */
export interface ProductDefinition {
  title: string;
  lines: Line[];
  products: Product[];
  features: Feature[];
  nodes: Description[];
  links: Wording[];
  rules?: Rule[];
  decisions?: Decision[];
}

export interface Description {
  id: string;
  code: string;
  label: string;
  summary: string;
  feature?: string;
  details?: string[];
}

export interface Wording {
  from: string;
  to: string;
  label?: string;
  when?: string;
}

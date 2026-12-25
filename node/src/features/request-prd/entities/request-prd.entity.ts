import type { Line, Product } from '../../product-definition/entities/product-definition.entity.js';
import type { PRD_STATES, RULE_CHECKS } from '../constants/request-prd.constant.js';

/** 구현하는 에이전트가 이것만 보고 만드는 문서예요. 대화에서 정한 것만 적고, 정하지 않은 칸은 비워 둬요. */
export interface Prd {
  /** 기능이 들어갈 제품군이에요. 맵에 없는 것이면 새로 만들어요. */
  line?: Line;
  /** 기능이 들어갈 제품이에요. 맵에 없는 것이면 새로 만들어요. */
  product?: Omit<Product, 'line'>;
  /** 사람이 할 수 있게 되는 일이에요. */
  can?: string;
  /** 만들면 달라질 거라고 보는 것이에요. */
  hypothesis?: string;
  rules: PrdRule[];
  /** 화면이 없는 기능이면 비어 있어요. */
  screens: PrdScreen[];
  /** 이번에 하지 않는 것이에요. */
  excluded: string[];
  /** 가설이 맞는지 보려고 측정할 행동이에요. */
  events: string[];
  /** 측정할 행동이 없으면 그 까닭이에요. */
  uncounted?: string;
  /** 다른 칸에 적을 수 없는 결정이에요. */
  decided: PrdDecision[];
  /** 대화에서 정하지 않고 역할에게 넘긴 물음과, 구현하다 막혀서 물은 것이에요. */
  asks: PrdAsk[];
  /** 아직 정하지 않은 물음이에요. */
  open: string[];
}

export interface PrdRule {
  /** 맵의 규칙과 테스트, 스크린샷이 함께 쓰는 이름이에요. PRD를 고쳐도 같은 규칙이면 그대로예요. */
  id: string;
  text: string;
  check: (typeof RULE_CHECKS)[number];
}

/** 테스트가 아니라 사람이 화면에서 봐야 하는 규칙이에요. */
export type ScreenRule = Pick<PrdRule, 'id' | 'text'>;

export interface PrdScreen {
  label: string;
  /** 어디에 나오는지예요. */
  place: string;
  states: string[];
}

export interface PrdDecision {
  question: string;
  answer: string;
}

export interface PrdAsk {
  id: string;
  /** 팀이 정한 결정 가운데 어디에 들어가는지예요. 어디에도 들어가지 않으면 참여자가 정해요. */
  topic?: string;
  question: string;
  /** 왜 사람이 정해야 하는지예요. */
  why: string;
  /** 에이전트가 추천하는 답이에요. */
  suggestion: string;
  /** 확정한 PRD를 구현하다 막혀서 물은 것인지예요. 답하면 확정을 다시 받지 않고 이어서 만들어요. */
  fromBuild?: boolean;
  /** 사람이 정한 답이에요. 아직 기다리면 없어요. */
  answer?: string;
}

/** 구현하는 에이전트가 막혀서 물은 것이에요. */
export type BuildAsk = Pick<PrdAsk, 'topic' | 'question' | 'why' | 'suggestion'>;

/** 사람이 화면에서 바로 고친 것이에요. 여기에 없는 칸은 대화와 결정으로만 바뀌어요. */
export interface PrdEdit extends Omit<Prd, 'line' | 'product' | 'rules' | 'asks'> {
  /** 보고 고친 PRD예요. 그사이 바뀌었으면 덮어쓰지 않아요. */
  version: number;
  rules: EditedRule[];
}

/** 새로 더한 규칙이면 `id`가 없고 서버가 지어요. */
export type EditedRule = Omit<PrdRule, 'id'> & Partial<Pick<PrdRule, 'id'>>;

/** 새로 적은 PRD를 가리켜요. 내용이 그대로면 `version`도 그대로예요. */
export interface PrdVersion {
  requestId: string;
  version: number;
  /** 더 정할 것이 없는지예요. */
  settled: boolean;
  /** 답을 기다리는 물음이에요. */
  asks: PrdAsk[];
}

export type PrdState = (typeof PRD_STATES)[number];

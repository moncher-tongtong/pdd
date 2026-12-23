import type { IDEA_STAGES, PLACE_KINDS, SUMMARY_STATES } from '../constants/idea.constant.js';

/** 사람이 처음 적는 생각이에요. */
export interface IdeaProposal {
  label: string;
  /** 무엇을 왜 하고 싶은지예요. */
  body: string;
  /** 참고할 Figma 화면의 주소예요. */
  figma?: string;
  /** 맵에서 고르고 적었으면 그 자리예요. */
  place?: Place;
}

export interface Place {
  kind: (typeof PLACE_KINDS)[number];
  id: string;
}

/** 이름은 맵이 바뀌어도 알 수 있게 올릴 때의 것을 제품군부터 이어 적어요. */
export interface NamedPlace extends Place {
  label: string;
}

export interface Opinion {
  /** 적은 사람의 id예요. */
  author: string;
  text: string;
  /** 1970년부터 센 초예요. */
  createdAt: number;
}

/** 모인 의견을 에이전트가 정리한 것이에요. 사람들은 이것을 보고 컨펌해요. */
export interface IdeaSummary {
  /** 지금 무엇이 불편한지예요. 의견에 없으면 비워 둬요. */
  problem?: string;
  /** 무엇을 하자는 것인지예요. */
  proposal: string;
  /** 하면 무엇이 달라질 거라고 보는지예요. */
  effect?: string;
  /** 의견이 모인 것이에요. */
  agreed: string[];
  /** 의견이 갈리거나 더 이야기해야 하는 것이에요. */
  open: string[];
}

export interface Confirmation {
  /** 컨펌한 사람의 id예요. */
  member: string;
  createdAt: number;
}

/** 의견을 모으는 자리예요. 컨펌하면 같은 id로 PRD를 쓸 요청이 생겨요. */
export interface Idea extends IdeaProposal {
  id: string;
  place?: NamedPlace;
  author: string;
  createdAt: number;
  /** 먼저 적은 것부터예요. */
  opinions: Opinion[];
  /** 함께 다듬고 PRD를 확정하는 사람의 id예요. */
  participants: string[];
  confirmation?: Confirmation;
}

export type SummaryState = (typeof SUMMARY_STATES)[number];
export type IdeaStage = (typeof IDEA_STAGES)[number];

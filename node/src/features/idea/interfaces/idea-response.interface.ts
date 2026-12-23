import type { NamedPlace } from '../../product-definition/entities/product-definition.entity.js';
import type { IdeaProposal, IdeaStage, IdeaSummary, SummaryState } from '../entities/idea.entity.js';

/** 사람은 모두 id가 아니라 이름으로 내놓아요. */
export interface IdeaResponse extends IdeaProposal {
  id: string;
  place?: NamedPlace;
  author: string;
  /** 내가 올렸는지예요. 올린 사람만 컨펌해요. */
  mine: boolean;
  createdAt: number;
  stage: IdeaStage;
  opinions: OpinionResponse[];
  participants: string[];
  /** 내가 참여하고 있는지예요. */
  joined: boolean;
  summaryState: SummaryState;
  /** 정리하고 있으면 시작한 때예요. */
  summarizingSince?: number;
  /** 마지막으로 정리한 것이에요. 다시 정리하는 동안에도 내놓아요. */
  summary?: IdeaSummary;
  /** 정리하지 못한 까닭이에요. */
  problem?: string;
  /** 지금 내가 컨펌할 수 없는 까닭이에요. */
  blocked?: string;
  /** 컨펌한 사람이에요. 있으면 같은 id의 요청에서 PRD를 쓰고 있어요. */
  confirmedBy?: string;
}

export interface OpinionResponse {
  id: number;
  author: string;
  text: string;
  createdAt: number;
  /** 올린 사람이 뺐는지예요. 뺀 의견은 PRD로 넘어가지 않아요. */
  dropped: boolean;
}

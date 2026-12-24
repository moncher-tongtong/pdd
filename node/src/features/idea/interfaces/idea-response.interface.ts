import type { NamedPlace } from '../../product-definition/entities/product-definition.entity.js';
import type { IdeaAction, IdeaProposal, IdeaStage, IdeaSummary } from '../entities/idea.entity.js';

/** 같은 단계에 있는 아이디어예요. */
export interface IdeaGroup {
  label: string;
  ideas: IdeaResponse[];
}

/** 사람은 모두 id가 아니라 이름으로 내놓아요. */
export interface IdeaResponse extends IdeaProposal {
  id: string;
  place?: NamedPlace;
  author: string;
  /** 내가 맡았는지예요. 올린 사람이 맡고, 나갔으면 서버를 띄운 사람이 이어받아요. 맡은 사람만 컨펌해요. */
  mine: boolean;
  createdAt: number;
  stage: IdeaStage;
  /** 단계의 이름이에요. */
  stageLabel: string;
  opinions: OpinionResponse[];
  participants: string[];
  /** 내가 참여하고 있는지예요. */
  joined: boolean;
  /** 정리하고 있으면 시작한 때예요. */
  summarizingSince?: number;
  /** 마지막으로 정리한 것이에요. 다시 정리하는 동안에도 내놓아요. */
  summary?: IdeaSummary;
  /** 정리하지 못한 까닭이에요. 컨펌한 뒤에는 PRD에서 이어 가서 없어요. */
  problem?: string;
  /** 지금 내가 컨펌할 수 없는 까닭이에요. */
  blocked?: string;
  /** 컨펌한 사람이에요. 있으면 같은 id의 요청에서 PRD를 쓰고 있어요. */
  confirmedBy?: string;
  /** 지금 이 아이디어에 할 수 있는 일이에요. 컨펌한 뒤에는 PRD에서 이어 가서 비어 있어요. */
  actions: IdeaActionResponse[];
}

export interface IdeaActionResponse {
  kind: IdeaAction;
  /** 보여 주지만 지금 내가 할 수 없는 까닭이에요. */
  blocked?: string;
}

export interface OpinionResponse {
  id: number;
  author: string;
  text: string;
  createdAt: number;
  /** 올린 사람이 뺐는지예요. 뺀 의견은 PRD로 넘어가지 않아요. */
  dropped: boolean;
}

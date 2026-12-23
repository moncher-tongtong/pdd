import type { NamedPlace } from '../../product-definition/entities/product-definition.entity.js';
import type { PrdStage } from '../../task/entities/task.entity.js';

/** 바로 시작한 작업을 누가 함께 확정하는지예요. 사람은 모두 id가 아니라 이름으로 내놓아요. */
export interface DirectWorkResponse {
  /** PRD를 쓰는 요청의 id예요. */
  id: string;
  label: string;
  place?: NamedPlace;
  stage: PrdStage;
  /** 내가 시작했는지예요. 시작한 사람은 참여를 그만두지 못해요. */
  mine: boolean;
  /** 내가 참여하고 있는지예요. */
  joined: boolean;
  participants: string[];
}

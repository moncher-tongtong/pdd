import type { IdeaResponse } from '../../idea/interfaces/idea-response.interface.js';
import type { Place } from '../../product-definition/entities/product-definition.entity.js';
import type { RequestStatusResponse } from '../../request-status/interfaces/request-status-response.interface.js';

/** 맵의 한 자리에 붙은 아이디어와 바로 시작한 작업이에요. */
export interface PlacePlan extends Place {
  ideas: Pick<IdeaResponse, 'id' | 'label' | 'stage' | 'stageLabel'>[];
  works: Pick<RequestStatusResponse, 'id' | 'label' | 'phase' | 'phaseLabel'>[];
}

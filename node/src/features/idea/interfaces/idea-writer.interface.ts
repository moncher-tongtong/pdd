import type { NamedPlace } from '../../product-definition/entities/product-definition.entity.js';
import type { IdeaProposal } from '../entities/idea.entity.js';

export interface IdeaSource extends IdeaProposal {
  place?: NamedPlace;
}

/** 처음 적은 생각을 정리하는 에이전트예요. */
export abstract class IdeaWriter {
  /** `schema`에 맞춰 적어요. 맞는지는 받는 쪽이 다시 봐요. `signal`이 오면 그만 적어요. */
  abstract write(source: IdeaSource, schema: object, signal: AbortSignal): Promise<unknown>;
}

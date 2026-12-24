import type { FeatureRequest } from '../../feature-request/entities/feature-request.entity.js';
import type { Line, Product, Rule } from '../../product-definition/entities/product-definition.entity.js';
import type { NamedMessage } from '../../request-chat/entities/request-chat.entity.js';
import type { Policy } from '../../team/entities/team.entity.js';
import type { Prd } from '../entities/request-prd.entity.js';

export interface PrdSource {
  request: FeatureRequest;
  messages: NamedMessage[];
  /** 지난번에 적은 것이에요. 처음이면 없어요. */
  prd?: Prd;
  /** 맵에 이미 있는 제품군, 제품, 규칙이에요. */
  lines: Line[];
  products: Product[];
  rules: Pick<Rule, 'id' | 'text'>[];
  /** 역할에게 넘겨야 하는 결정이에요. */
  policies: Policy[];
}

/** 대화에서 정한 것을 PRD로 옮겨 적는 에이전트예요. */
export abstract class PrdWriter {
  /** `schema`에 맞춰 적어요. 맞는지는 받는 쪽이 다시 봐요. `signal`이 오면 그만 적어요. */
  abstract write(source: PrdSource, schema: object, signal: AbortSignal): Promise<unknown>;
}

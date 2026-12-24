import type { FeatureRequest } from '../../feature-request/entities/feature-request.entity.js';
import type { Prd } from '../../request-prd/entities/request-prd.entity.js';
import type { Policy } from '../../team/entities/team.entity.js';
import type { NamedMessage } from '../entities/request-chat.entity.js';

export interface ChatTurn {
  request: FeatureRequest;
  messages: NamedMessage[];
  session?: string;
  /** 지금까지 옮겨 적은 PRD예요. 사람이 옆에서 보고 있어서 에이전트도 같은 것을 봐야 말이 어긋나지 않아요. */
  prd?: Prd;
  /** 그 PRD를 확정하려면 더 정해야 하는 것이에요. 남아 있는데 다 정했다고 말하지 않게 알려요. */
  left: string[];
  /** 대화에서 정하지 않고 역할에게 넘기는 결정이에요. */
  policies: Policy[];
}

/** 요청을 함께 구체화하는 에이전트예요. 앱의 코드를 읽기만 해요. */
export abstract class ChatAgent {
  /** 마지막 말에 답해요. 답을 쓰는 동안 지금까지 쓴 것을 `onText`로 알리고, `signal`이 오면 그만 써요. */
  abstract reply(
    turn: ChatTurn,
    onText: (text: string) => void,
    signal: AbortSignal,
  ): Promise<{ text: string; session: string }>;
}

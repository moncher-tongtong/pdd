import type { IdeaProposal, NamedPlace } from '../entities/idea.entity.js';

export interface IdeaSource extends IdeaProposal {
  place?: NamedPlace;
  /** 먼저 적은 것부터예요. `author`는 사람의 이름이에요. */
  opinions: { author: string; text: string }[];
}

/** 모인 의견을 정리하는 에이전트예요. */
export abstract class IdeaWriter {
  /** `schema`에 맞춰 적어요. 맞는지는 받는 쪽이 다시 봐요. */
  abstract write(source: IdeaSource, schema: object): Promise<unknown>;
}

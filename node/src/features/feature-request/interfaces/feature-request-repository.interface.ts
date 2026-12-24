import type { FeatureRequest } from '../entities/feature-request.entity.js';

/** 기능 요청을 두는 곳이에요. 서버를 다시 띄워도 남아 있어야 해요. */
export abstract class FeatureRequestRepository {
  abstract save(request: FeatureRequest): void;
  abstract chooseDeploy(id: string, deployNow: boolean): void;
  abstract changeParticipants(id: string, participants: string[]): void;
  /** 요청을 두고 나눈 대화와 PRD, 결정, 만든 기록까지 함께 지워요. */
  abstract remove(id: string): void;
  /** 요청을 지운 때를 1970년부터 센 초예요. 지운 적이 없거나, 지운 뒤에 다시 받았으면 없어요. */
  abstract removedAt(id: string): number | undefined;
  /** 먼저 받은 것부터 돌려줘요. */
  abstract findAll(): FeatureRequest[];
  abstract find(id: string): FeatureRequest | undefined;
}

import type { FeatureRequest } from '../entities/feature-request.entity.js';

/** 기능 요청을 두는 곳이에요. 서버를 다시 띄워도 남아 있어야 해요. */
export abstract class FeatureRequestRepository {
  abstract save(request: FeatureRequest): void;
  abstract chooseDeploy(id: string, deployNow: boolean): void;
  /** 먼저 받은 것부터 돌려줘요. */
  abstract findAll(): FeatureRequest[];
}

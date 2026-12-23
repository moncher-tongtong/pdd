import type { Build } from '../entities/request-build.entity.js';

export abstract class RequestBuildRepository {
  /** 만들기 시작한 것을 적고 그 id를 돌려줘요. */
  abstract start(requestId: string, prdVersion: number): number;
  abstract finish(id: number, problem?: string): void;
  abstract latest(requestId: string): Build | undefined;
}

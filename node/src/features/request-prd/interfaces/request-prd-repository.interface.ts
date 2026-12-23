import type { Prd } from '../entities/request-prd.entity.js';

export abstract class RequestPrdRepository {
  /** 앞의 것을 지우지 않고 쌓아요. */
  abstract add(requestId: string, prd: Prd): void;
  abstract latest(requestId: string): { version: number; prd: Prd } | undefined;
}

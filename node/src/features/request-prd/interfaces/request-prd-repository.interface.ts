import type { Prd } from '../entities/request-prd.entity.js';

export abstract class RequestPrdRepository {
  /** 앞의 것을 지우지 않고 쌓아요. */
  abstract add(requestId: string, prd: Prd): void;
  abstract latest(requestId: string): { version: number; prd: Prd } | undefined;
  /** 옮겨 적기 시작했다고 남겨요. 마치기 전에 서버가 꺼지면 다시 켠 서버가 이것을 보고 알아요. */
  abstract beginWriting(requestId: string): void;
  abstract endWriting(requestId: string): void;
  abstract isWriting(requestId: string): boolean;
}

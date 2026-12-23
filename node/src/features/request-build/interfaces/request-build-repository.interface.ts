import type { Build, BuildStep } from '../entities/request-build.entity.js';

export abstract class RequestBuildRepository {
  /** 만들기 시작한 것을 적고 그 id를 돌려줘요. */
  abstract start(requestId: string, prdVersion: number): number;
  abstract finish(id: number, end: Pick<Build, 'problem' | 'held' | 'merged' | 'range'>): void;
  abstract addStep(id: number, step: Omit<BuildStep, 'at'>): void;
  /** 그 요청을 만들면서 한 일을 이어서 만든 것까지 모두, 먼저 한 것부터 돌려줘요. */
  abstract steps(requestId: string): BuildStep[];
  /** 한 번이라도 `main`에 합쳤는지예요. */
  abstract merged(requestId: string): boolean;
  abstract latest(requestId: string): Build | undefined;
}

import type { BuildState } from '../entities/request-build.entity.js';

export interface RequestBuildResponse {
  state: BuildState;
  /** 만드는 동안 에이전트가 마지막으로 한 말이에요. */
  doing?: string;
  /** 만들지 못한 까닭이에요. */
  problem?: string;
  /** 만들었지만 아직 `main`에 합치지 않은 까닭이에요. */
  held?: string;
  /** 만든 것이 있는 앱 저장소의 브랜치예요. */
  branch?: string;
}

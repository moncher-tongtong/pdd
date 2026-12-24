import type { PrdRule } from '../../request-prd/entities/request-prd.entity.js';
import type { BuildState, BuildStep, FileChange } from '../entities/request-build.entity.js';

/** 만들면서 바뀐 것이에요. */
export interface BuildChanges {
  /** 바뀐 파일의 수예요. */
  count: number;
  /** 모든 파일에서 더한 줄이에요. */
  added: number;
  /** 모든 파일에서 지운 줄이에요. */
  removed: number;
  files: FileChange[];
}

export interface RequestBuildResponse {
  state: BuildState;
  /** 만들거나 합치는 동안 마지막으로 한 일이에요. */
  doing?: Pick<BuildStep, 'kind' | 'text'>;
  /** 만들거나 합치기 시작한 때예요. 1970년부터 센 초예요. */
  startedAt?: number;
  /** 지금 취소할 수 있는지예요. */
  cancelable: boolean;
  /** 취소하는 것이 합치기인지예요. 취소를 마치면 만든 것을 다시 볼 차례로 돌아가요. */
  cancelingMerge?: boolean;
  /** 만들지 못했거나 이어 가지 못하는 까닭이에요. */
  problem?: string;
  /** 만들었지만 아직 `main`에 합치지 않은 까닭이에요. */
  held?: string;
  /** 내가 만들거나 취소하거나 합칠 수 없는 까닭이에요. */
  locked?: string;
  /** 합치기 전에 사람이 화면에서 봐야 하는 규칙이에요. */
  toSee?: Pick<PrdRule, 'id' | 'text'>[];
  /** 지금 PRD를 지울 수 없는 까닭이에요. */
  kept?: string;
  /** 만든 것이 있는 앱 저장소의 브랜치예요. */
  branch?: string;
}

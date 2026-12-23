import type { BUILD_STATES, STEP_KINDS } from '../constants/request-build.constant.js';

export type BuildState = (typeof BUILD_STATES)[number];

/** PRD 하나를 앱으로 만든 일이에요. */
export interface Build {
  id: number;
  /** 만든 PRD의 판이에요. */
  prdVersion: number;
  /** 끝난 때예요. 1970년부터 센 초예요. 없으면 만들고 있거나 만들다 서버가 꺼졌어요. */
  finishedAt?: number;
  /** 만들지 못한 까닭이에요. */
  problem?: string;
  /** 만들었지만 `main`에 합치지 않은 까닭이에요. */
  held?: string;
  /** `main`에 합쳤는지예요. */
  merged: boolean;
}

/** 만들면서 한 일 하나예요. */
export interface BuildStep {
  /** 한 때예요. 1970년부터 센 초예요. */
  at: number;
  kind: (typeof STEP_KINDS)[number];
  text: string;
  /** 고친 파일에 적은 내용이에요. */
  detail?: string;
}

/** 에이전트가 일을 마치고 내놓는 것이에요. */
export interface BuildOutcome {
  /** PRD의 규칙마다 그것을 확인하는 테스트예요. 이름은 스캐너가 읽은 그대로예요. */
  covered: { rule: string; tests: string[] }[];
  /** 사람이 정해야만 이어 갈 수 있는 물음이에요. */
  question?: string;
}

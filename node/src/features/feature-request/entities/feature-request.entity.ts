import type { CHANGE_KINDS, CHANGE_SIGNS, STATUSES, STEPS } from '../constants/feature-request.constant.js';

export type Step = (typeof STEPS)[number];
export type Status = (typeof STATUSES)[number];
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type ChangeSign = (typeof CHANGE_SIGNS)[number];

/** 사람이 양식에 적는 새 기능이에요. */
export interface FeatureProposal {
  product: string;
  label: string;
  can: string;
  hypothesis: string;
  rules: string[];
  /** 가설을 확인할 이벤트의 이름이에요. 없으면 이벤트를 남기지 않아요. */
  event?: string;
}

/** 규칙 하나를 화면에서 확인한 결과예요. 요청의 `rules`와 순서가 같아요. */
export interface Verdict {
  passed: boolean;
  note: string;
}

export interface MapChange {
  kind: ChangeKind;
  sign: ChangeSign;
  label: string;
}

export interface FeatureRequest extends FeatureProposal {
  id: string;
  /** 1970년부터 센 초예요. */
  createdAt: number;
  step: Step;
  status: Status;
  /** 멈춘 까닭이나 에이전트가 사람에게 묻는 말이에요. */
  reason?: string;
  /** 다음 구현에서 고칠 것이에요. */
  feedback?: string;
  /** 사람이 마지막으로 손댄 뒤에 QA가 구현으로 되돌린 횟수예요. */
  reworks: number;
  verdicts?: Verdict[];
  /** 지금 맵과 견줘 이 요청이 바꾸는 것이에요. */
  changes?: MapChange[];
}

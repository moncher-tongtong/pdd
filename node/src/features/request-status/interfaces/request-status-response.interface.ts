import type { FeatureRequest } from '../../feature-request/entities/feature-request.entity.js';
import type { Action, Phase, Tone } from '../entities/request-status.entity.js';

/** 목록에서 함께 보여 줄 요청이에요. */
export interface StatusGroup {
  label: string;
  requests: RequestStatusResponse[];
}

/** 요청 하나의 지금 모습이에요. 사람은 모두 id가 아니라 이름으로 내놓아요. */
export interface RequestStatusResponse extends FeatureRequest {
  /** 내가 시작했는지예요. */
  mine: boolean;
  /** 내가 참여하고 있는지예요. */
  joined: boolean;
  phase: Phase;
  phaseLabel: string;
  /** 지금 무엇을 하거나 기다리는지예요. 알릴 것이 없으면 없어요. */
  note?: StatusNote;
  /** 지금 이 요청에 할 수 있는 일이에요. */
  actions: StatusAction[];
}

export interface StatusNote {
  tone: Tone;
  text: string;
  /** 하기 시작한 때예요. 1970년부터 센 초예요. */
  since?: number;
}

export interface StatusAction {
  kind: Action;
  /** 보여 주지만 지금 내가 할 수 없는 까닭이에요. */
  blocked?: string;
}

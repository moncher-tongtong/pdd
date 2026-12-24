import type { StoreApp } from '../entities/release.entity.js';

/** 배포에 들었거나 기다리는 기능이에요. */
export interface ReleasedFeature {
  requestId: string;
  label: string;
  /** 배포를 누르지 않았지만 먼저 합쳐 둬서 함께 나가는 것이에요. */
  carried: boolean;
}

export interface QueuedFeature extends Omit<ReleasedFeature, 'carried'> {
  /** 배포를 누른 때예요. 1970년부터 센 초예요. */
  at: number;
  /** 내가 뺄 수 없는 까닭이에요. */
  locked?: string;
}

/** 아직 나가지 않은 배포예요. */
export interface CurrentRelease {
  /** `1.3.0 버전`이나 `서버`예요. */
  name: string;
  /** 지금 하고 있거나 기다리는 것이에요. 멈췄으면 그 까닭이에요. */
  text: string;
  /** 사람이 다시 시켜야 하는지예요. */
  stuck: boolean;
  /** 지금 단계에 들어섰거나 멈춘 때예요. 1970년부터 센 초예요. */
  since: number;
  features: ReleasedFeature[];
  /** 내가 다시 제출할 수 없는 까닭이에요. 멈췄을 때만 봐요. */
  locked?: string;
}

export interface PastRelease {
  name: string;
  /** 나간 때예요. 1970년부터 센 초예요. */
  at: number;
  features: ReleasedFeature[];
}

/** 마지막으로 본 App Store Connect의 가장 새로운 버전이에요. */
export interface StoreState {
  /** 1970년부터 센 초예요. */
  at: number;
  text: string;
  /** 읽지 못한 까닭이에요. */
  problem?: string;
}

export interface ReleaseResponse {
  /** 아직 아무것도 배포할 수 없는 까닭이에요. */
  blocked?: string;
  /** App Store에 내는 배포예요. */
  current?: CurrentRelease;
  /** 서버만 바뀐 기능의 배포예요. */
  server?: CurrentRelease;
  queue: QueuedFeature[];
  /** 기다리는 것이 언제 나가는지, 또는 왜 나가지 못하는지예요. */
  queueNote?: string;
  /** 나중에 나간 것부터예요. */
  past: PastRelease[];
  store?: StoreState;
}

export interface ReleaseSettingResponse {
  /** 바꿀 수 있는 사람에게만 알려요. */
  issuer?: string;
  key?: string;
  app?: StoreApp;
  notes?: string;
  exempt: boolean;
  /** 앱의 서버를 올릴 Fly.io의 조직이에요. */
  org?: string;
  /** 앱이 부르는 서버의 주소예요. 처음 올리면 생겨요. */
  server?: string;
  /** 이은 열쇠로 배포할 수 있는 앱이에요. 바꿀 수 없는 사람에게는 고른 앱만 알려요. */
  apps: StoreApp[];
  /** App Store Connect를 읽지 못한 까닭이에요. */
  problem?: string;
  /** 내가 바꿀 수 없는 까닭이에요. */
  locked?: string;
}

/** 요청 하나에서 본 배포예요. */
export interface RequestRelease {
  /** 배포를 누를 수 있는지예요. */
  offered: boolean;
  /** 기다리는 것에서 뺄 수 있는지예요. */
  queued: boolean;
  /** 누를 수 없거나 뺄 수 없는 까닭이에요. */
  blocked?: string;
  text?: string;
  /** 사람이 다시 시켜야 하는지예요. */
  stuck: boolean;
  /** 지금 하고 있으면 하기 시작한 때예요. 1970년부터 센 초예요. */
  since?: number;
}

/** 사람에게 알릴, 나갔거나 멈춘 배포예요. */
export interface ReleaseEnd {
  name: string;
  problem?: string;
  at: number;
  requests: string[];
}

import type { OpenApi } from '../../../utils/api-change.util.js';
import type { RELEASE_LANES, RELEASE_STAGES } from '../constants/release.constant.js';

export type ReleaseStage = (typeof RELEASE_STAGES)[number];
export type ReleaseLane = (typeof RELEASE_LANES)[number];

/** 한 번에 내놓는 것이에요. 반려되거나 멈추면 같은 것을 고쳐서 다시 제출해요. */
export interface Release {
  id: number;
  lane: ReleaseLane;
  /** 앱의 버전이에요. 서버만 내놓으면 비어 있어요. */
  version: string;
  /** 앱을 올릴 때마다 커지는 빌드 번호예요. 서버만 내놓으면 비어 있어요. */
  build: string;
  /** 내놓을 `main`의 커밋이에요. */
  commit: string;
  stage: ReleaseStage;
  /** 지금 단계에 들어섰거나 멈춘 때예요. 1970년부터 센 초예요. */
  stagedAt: number;
  /** 사람이 다시 시켜야 하는 까닭이에요. */
  problem?: string;
  releasedAt?: number;
}

/** 배포할 기능 하나예요. `main`에 합칠 때마다 하나씩 생겨요. */
export interface ReleaseItem {
  /** 합친 구현의 id예요. */
  build: number;
  requestId: string;
  /** 배포를 누르지 않았지만 먼저 합쳐 둬서 함께 나가는 것이에요. */
  carried: boolean;
  /** 배포를 누른 때예요. 1970년부터 센 초예요. */
  at: number;
}

/** 사람이 배포를 누른 것이에요. */
export interface Press {
  member: string;
  /** 누를 때 맡고 있던 역할의 이름이에요. */
  roles: string[];
  /** 1970년부터 센 초예요. */
  createdAt: number;
}

export interface StoreApp {
  id: string;
  name: string;
}

/** App Store Connect에 있는 버전이에요. `state`는 App Store Connect가 준 그대로예요. */
export interface StoreVersion {
  version: string;
  state: string;
}

/** 마지막으로 본 App Store Connect예요. */
export interface StoreLook {
  /** 1970년부터 센 초예요. */
  at: number;
  versions: StoreVersion[];
  /** 읽지 못한 까닭이에요. `versions`는 그 앞에 읽은 것이에요. */
  problem?: string;
}

/** 마지막으로 띄운 서버예요. */
export interface AppServer {
  commit: string;
  url: string;
  /** 이미 나간 앱이 여기에 맞춰 불러서, 다음 서버도 이 요청을 받아야 해요. */
  api: OpenApi;
}

/** 앱의 서버를 올릴 Fly.io의 자리예요. 토큰은 이은 Mac에만 있어요. */
export interface ServerHost {
  org: string;
  app: string;
}

export interface ReleaseSetting {
  /** 열쇠를 이은 App Store Connect의 issuer ID예요. */
  issuer?: string;
  /** 열쇠의 ID예요. 열쇠는 이은 Mac에만 있어요. */
  key?: string;
  app?: StoreApp;
  /** 모든 언어의 '이 버전의 새로운 기능'에 적는 글이에요. */
  notes?: string;
  /** HTTPS처럼 수출 신고를 하지 않아도 되는 암호화만 쓰는지예요. */
  exempt: boolean;
  host?: ServerHost;
}

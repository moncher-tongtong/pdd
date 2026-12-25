import type { ServerPlan } from '../../../utils/server-plan.util.js';
import type { Assignment } from '../../agent/interfaces/agents.interface.js';
import type { BuildAsk } from '../../request-prd/entities/request-prd.entity.js';
import type { BUILD_STATES, CHANGE_KINDS, STEP_KINDS } from '../constants/request-build.constant.js';

export type BuildState = (typeof BUILD_STATES)[number];

/** PRD 하나를 앱으로 만들거나, 만든 것을 합친 일이에요. */
export interface Build {
  id: number;
  requestId: string;
  /** 만든 PRD의 판이에요. */
  prdVersion: number;
  /** 이 일을 시킨 사람이에요. 없으면 프로젝트의 Mac에서 만든 것이에요. */
  person?: string;
  /** 만들던 사본이 있는 Mac이에요. 사본을 열어야 생겨요. */
  seat?: string;
  /** 만들기 시작한 에이전트예요. 하다가 끊기면 그사이 설정을 바꿨어도 그대로 이어서 만들어요. */
  assigned?: Assignment;
  /** 사람이 만든 것을 보고 합치라고 했는지예요. */
  merges: boolean;
  /** 시작한 때예요. 1970년부터 센 초예요. */
  startedAt: number;
  /** 만들지 못한 까닭이에요. */
  problem?: string;
  /** 만들었지만 `main`에 합치지 않은 까닭이에요. */
  held?: string;
  /** `main`에 합쳤는지예요. */
  merged: boolean;
  /** 앱의 서버를 고쳤을 때 거기에 적힌 서버 구성이에요. 마쳐야 생겨요. */
  hosting?: ServerPlan;
  /** 에이전트에게 고치라고 했지만 아직 검사를 통과하지 못한 까닭이에요. 이어서 만드는 에이전트가 먼저 고쳐요. */
  unfixed?: string;
  /** 사람이 돌려보내면서 적은 고칠 것이에요. 고친 것을 사람이 볼 때까지 만드는 에이전트에게 다시 알려요. */
  wanted?: string;
  /** 만들면서 바뀐 범위예요. 검사를 통과해야 생겨요. */
  range?: ChangeRange;
  /** 만든 것을 올린 GitHub PR의 주소예요. `range` 없이 있으면 다른 Mac이 만들어 올린 것을 이어받은 것이에요. */
  pull?: string;
}

/** 앱 저장소의 두 커밋이에요. `head`가 검사를 통과한 커밋이라, 합칠 때는 그 커밋만 합쳐요. */
export interface ChangeRange {
  base: string;
  head: string;
}

/** `main`에 합친 것이에요. 다시 확정해서 또 합친 요청은 합칠 때마다 하나씩 있어요. */
export interface Landed {
  /** 합친 `Build`의 id예요. */
  build: number;
  requestId: string;
  /** 합친 `main`의 커밋이에요. */
  head: string;
  /** 앱은 그대로고 앱의 서버만 바뀌었는지예요. */
  serverOnly: boolean;
}

/** 만들면서 바뀐 파일 하나예요. */
export interface FileChange {
  path: string;
  /** 옮긴 파일의 앞선 경로예요. */
  was?: string;
  kind: (typeof CHANGE_KINDS)[number];
  added: number;
  removed: number;
  /** 바뀐 줄과 그 둘레예요. 줄마다 첫 글자가 `+`, `-`, 빈칸이고 자리를 적은 줄은 `@@`로 시작해요. */
  patch: string;
}

/** 검사를 통과한 것이에요. 사본을 지워도 볼 수 있게 적어 둬요. */
export interface Made {
  range: ChangeRange;
  files: FileChange[];
  /** 화면으로 확인할 규칙마다 그 규칙이 보이는 PNG예요. 키는 규칙의 id예요. */
  shots: Record<string, Uint8Array>;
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
  /** PRD의 측정할 행동마다 그것을 남기는 이벤트예요. 키는 원격에서 쓰는 이름이에요. */
  counted: { event: string; key: string }[];
  /** 사람이 정해야만 이어 갈 수 있는 물음이에요. */
  ask?: BuildAsk;
}

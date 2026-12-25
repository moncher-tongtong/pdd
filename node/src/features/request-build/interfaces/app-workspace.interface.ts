import type { AgentId } from '../../agent/entities/agent.entity.js';
import type { CodeStructure } from '../../code-structure/entities/code-structure.entity.js';
import type { Prd } from '../../request-prd/entities/request-prd.entity.js';
import type { Made } from '../entities/request-build.entity.js';

/** 사본의 제품 정의와 코드 구조예요. 합치면 앱의 맵이 돼요. */
export interface MappedCopy {
  definition: unknown;
  structure: CodeStructure;
  /** 앱의 서버 구성을 적은 파일의 내용이에요. 파일이 없으면 `null`이고, 0.0.4까지의 Mac은 알려 주지 않아요. */
  hosting?: string | null;
}

/** 사본을 열 요청과 거기서 할 일이에요. */
export interface Opening {
  request: string;
  /** 요청을 받은 때예요. 1970년부터 센 초예요. */
  createdAt: number;
  /** 지운 요청의 아이디어를 다시 컨펌했으면 앞의 요청을 지운 때예요. id가 같아서 때로 가려요. */
  removedAt?: number;
  prd: Prd;
  agent: AgentId;
  /** 이미 검사를 통과해서 합치기만 하면 되는 커밋이에요. */
  checked?: string;
}

/** PR에 적을 글이에요. */
export interface PullText {
  title: string;
  body: string;
}

/** 요청의 사본이 보고 있는 앱 저장소의 브랜치예요. */
export const branchOf = (requestId: string): string => `request/${requestId}`;

/** 앱을 만드는 에이전트가 적고, 확정하면 배포가 그대로 띄우는 앱의 서버 구성이에요. */
export const SERVER_PLAN_FILE = 'Server/hosting.json';

/**
 * 요청마다 앱 저장소의 사본을 따로 두고 그 안에서 만들어요. 사람이 쓰는 폴더는 건드리지 않아요.
 *
 * 앱 저장소가 다른 컴퓨터에 있어도 되게, JSON으로 보낼 수 있는 것만 주고받아요.
 */
export abstract class AppWorkspace {
  /**
   * `agent`가 만들 수 있게 사본을 마련하고, `main`과 합치다 부딪힌 파일을 돌려줘요. 만들던 사본이 있으면 그사이 바뀐
   * `main`을 합쳐서 이어 쓰고, 에이전트가 고칠 수 없는 파일은 `main`의 것으로 되돌려요.
   *
   * `removedAt`보다 먼저 만들던 사본은 사람이 버린 것이라 이어 쓰지 않아요. 사본에 `checked`가 없으면 만든 것 없이
   * 합치지 않게 던져요.
   */
  abstract open(opening: Opening, signal: AbortSignal): Promise<string[]>;
  /** 사본을 마련한 뒤로 에이전트가 고칠 수 없는 파일에서 바뀐 것을 되돌리고, 되돌린 파일을 돌려줘요. */
  abstract restore(requestId: string, signal: AbortSignal): Promise<string[]>;
  /** 사본에서 바뀐 것을 모두 커밋해요. */
  abstract commit(requestId: string, message: string, signal: AbortSignal): Promise<void>;
  /** 앱의 검사를 돌려요. 걸리면 고칠 것을 `problem`으로, 통과하면 읽은 것을 돌려줘요. */
  abstract check(requestId: string, signal: AbortSignal): Promise<{ problem: string } | MappedCopy>;
  /** `rules` 가운데 검사가 화면의 이미지를 남기지 않은 규칙이에요. 이미지를 남기지 않는 앱이면 비어 있어요. */
  abstract unseen(requestId: string, rules: string[], signal: AbortSignal): Promise<string[]>;
  /** 아직 `main`에 없는 것이에요. */
  abstract made(requestId: string, signal: AbortSignal): Promise<Omit<Made, 'shots'>>;
  /**
   * `rule`이 보이는 화면을 찍은 PNG를 base64로 적은 것이에요. 찍은 것이 없으면 `null`이에요.
   *
   * 여러 장을 한 번에 보내면 서버가 받는 크기를 넘을 수 있어서 하나씩 받아요.
   */
  abstract shot(requestId: string, rule: string, signal: AbortSignal): Promise<string | null>;
  /**
   * `checked`를 합친 맵이에요. 제품 정의와 서버 구성은 사본의 마지막 커밋에서, 코드 구조는 사본의 파일에서 읽어요.
   *
   * 이미 `main`에 들어가 있으면 사본을 지웠거나 다음 것을 만들고 있을 수 있어서 앱의 `main`과 앱 폴더에서 읽어요.
   */
  abstract map(requestId: string, checked: string, signal: AbortSignal): Promise<MappedCopy>;
  /**
   * 검사를 통과한 커밋 `checked`를 GitHub에 올려 PR을 열고 그 주소를 돌려줘요. 이미 열려 있으면 고쳐 적어요. GitHub에 없는
   * 앱이면 `null`이에요.
   */
  abstract propose(
    requestId: string,
    checked: string,
    text: PullText,
    signal: AbortSignal,
  ): Promise<string | null>;
  /**
   * 검사를 통과한 커밋 `checked`를 앱의 `main`에 합치고 `main`의 커밋을 돌려줘요. GitHub에 있는 앱이면 PR을 합쳐요. 맵이
   * 읽을 테스트 결과도 앱으로 옮겨요. 합치지 못하면 까닭을 던져요.
   *
   * 그 뒤에 `main`이나 사본, PR이 바뀌었으면 검사하지 않은 조합이 되니 합치지 않고 `null`을 돌려줘요. 이미 `main`에
   * 들어가 있으면 합친 것이라, 답을 받지 못했으면 다시 불러도 돼요. 옮기기 시작한 뒤에는 멈추라고 해도 끝까지 옮겨요.
   */
  abstract merge(requestId: string, checked: string, signal: AbortSignal): Promise<string | null>;
}

export abstract class AppWorkspaces {
  /** `person`이 시킨 일을 할 Mac의 사본이에요. 없으면 프로젝트의 Mac의 것이에요. */
  abstract of(person: string | undefined): AppWorkspace;
}

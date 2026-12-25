import type { Policy } from '../../team/entities/team.entity.js';
import type { Prd } from '../../request-prd/entities/request-prd.entity.js';
import type { BuildStep } from '../entities/request-build.entity.js';

/** 앱 저장소가 다른 컴퓨터에 있어도 되게, JSON으로 보낼 수 있는 것만 담아요. */
export interface BuildTurn {
  /** 만들 요청의 id예요. 그 요청의 사본에서 만들어요. */
  request: string;
  prd: Prd;
  /** 막혔을 때 맡은 역할에게 물어야 하는 결정이에요. */
  policies: Policy[];
  /** 앱의 서버를 고쳤을 때 그 구성을 어떻게 정하고 적을지예요. */
  serverPlan: string;
  /** 만들던 것에서 고칠 것이에요. 처음이면 없어요. `session`이 없으면 만들던 에이전트가 아니라 새로 시작한 에이전트예요. */
  rework?: { session?: string; problem: string };
}

/** PRD를 보고 코드와 테스트를 쓰는 에이전트예요. */
export abstract class BuildAgent {
  /** `schema`에 맞춰 답해요. 맞는지는 받는 쪽이 다시 봐요. 말하거나 도구를 쓸 때마다 `onStep`으로 알려요. */
  abstract build(
    turn: BuildTurn,
    schema: object,
    onStep: (step: Omit<BuildStep, 'at'>) => void,
    signal: AbortSignal,
  ): Promise<{ outcome: unknown; session: string }>;
}

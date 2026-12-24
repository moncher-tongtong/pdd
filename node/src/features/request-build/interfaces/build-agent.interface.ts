import type { Policy } from '../../team/entities/team.entity.js';
import type { Prd } from '../../request-prd/entities/request-prd.entity.js';
import type { BuildStep } from '../entities/request-build.entity.js';

export interface BuildTurn {
  /** 앱 저장소의 사본이 있는 폴더예요. */
  folder: string;
  prd: Prd;
  /** 막혔을 때 맡은 역할에게 물어야 하는 결정이에요. */
  policies: Policy[];
  /** 고치지 못하게 막을 경로예요. */
  locked: readonly string[];
  /** 만들던 것에서 고칠 것이에요. 처음이면 없어요. `session`이 없으면 만들던 에이전트가 아니라 새로 시작한 에이전트예요. */
  rework?: { session?: string; problem: string };
}

/** PRD를 보고 코드와 테스트를 쓰는 에이전트예요. */
export abstract class BuildAgent {
  /** 에이전트가 찾아 쓰는 플러그인을 사본에 깔아요. 깔 것이 없는 에이전트는 아무 일도 하지 않아요. */
  async prepare(_folder: string, _signal: AbortSignal): Promise<void> {}
  /** `schema`에 맞춰 답해요. 맞는지는 받는 쪽이 다시 봐요. 말하거나 도구를 쓸 때마다 `onStep`으로 알려요. */
  abstract build(
    turn: BuildTurn,
    schema: object,
    onStep: (step: Omit<BuildStep, 'at'>) => void,
    signal: AbortSignal,
  ): Promise<{ outcome: unknown; session: string }>;
}

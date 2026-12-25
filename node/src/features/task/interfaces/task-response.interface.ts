import type { ServerPlanSheet } from '../../../utils/server-plan.util.js';
import type { ScreenRule } from '../../request-prd/entities/request-prd.entity.js';
import type { PrdResponse } from '../../request-prd/interfaces/request-prd-response.interface.js';
import type { Task, Vote } from '../entities/task.entity.js';

export interface VoteResponse extends Vote {
  /** 결정한 사람의 지금 이름이에요. */
  name: string;
}

export interface TaskResponse extends Omit<Task, 'hosting' | 'replaced'> {
  votes: VoteResponse[];
  /** 어느 요청의 결정인지예요. */
  label: string;
  /** 무엇을 결정하는지예요. */
  topic: string;
  /** 기다리는 동안 누가 몇 명 더 필요한지예요. 끝났으면 비어 있어요. */
  needs: NeedProgress[];
  /** 기다리는 동안 결정해야 할 역할이나 사람을 이은 말이에요. */
  waited?: string;
  /** 기다리는 동안 필요한 결정 가운데 모인 몫이에요. 0부터 1까지예요. */
  progress?: number;
  /** 기다리는 동안 답 칸에 미리 적어 둘 답이에요. 마지막에 나온 답이나, 아직 없으면 에이전트가 권한 답이에요. */
  proposed?: string;
  /** 내가 결정할 차례인지예요. */
  mine: boolean;
  /** 지금 내가 결정할 수 없는 까닭이에요. */
  blocked?: string;
  /** PRD를 확정하거나 물음에 답하는 동안 볼 PRD예요. */
  prd?: PrdResponse;
  /** 보고 합칠지 정하는 동안 화면에서 봐야 하는 규칙이에요. */
  toSee?: ScreenRule[];
  /** 확정할 서버 구성과 예상 비용이에요. */
  serverPlan?: ServerPlanSheet;
  /** 에이전트가 이야기를 PRD에 옮기는 동안 무엇을 하고 있는지예요. */
  doing?: string;
}

export interface NeedProgress {
  label: string;
  count: number;
  done: number;
}

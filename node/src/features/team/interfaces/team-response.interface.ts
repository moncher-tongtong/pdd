import type { Team } from '../entities/team.entity.js';

export interface TeamResponse extends Team {
  /** 지금 쓰고 있는 사람의 id예요. */
  me: string;
  /** 내가 팀을 바꿀 수 없는 까닭이에요. */
  locked?: string;
  /** 사람이 빠져서 끝낼 수 없게 된 결정이에요. 사람을 더하거나 규칙을 바꿔야 해요. */
  short: string[];
}

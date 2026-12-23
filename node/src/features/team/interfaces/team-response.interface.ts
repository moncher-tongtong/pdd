import type { Team } from '../entities/team.entity.js';

export interface TeamResponse extends Team {
  /** 지금 쓰고 있는 사람의 id예요. */
  me: string;
  /** 내가 팀을 바꿀 수 없는 까닭이에요. */
  locked?: string;
}

import type { Team } from '../entities/team.entity.js';

export interface TeamResponse extends Team {
  /** 지금 쓰고 있는 사람의 id예요. */
  me: string;
}

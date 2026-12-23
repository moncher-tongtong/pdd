import type { Team } from '../entities/team.entity.js';

export abstract class TeamRepository {
  /** 누가 바꿨는지와 함께 쌓아요. 앞의 것은 지우지 않아요. */
  abstract add(team: Team, author: string): void;
  abstract latest(): Team | undefined;
}

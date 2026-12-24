import type { Team } from '../entities/team.entity.js';

/** 사람의 이름과 GitHub에서 쓰는 이름은 사람마다 하나라서 팀과 함께 적지 않고, 꺼낼 때 붙여요. */
export abstract class TeamRepository {
  /** 누가 바꿨는지와 함께 쌓아요. 앞의 것은 지우지 않아요. 처음 보는 사람이면 이 서버의 사람으로도 더해요. */
  abstract add(project: string, team: Team, author: string): void;
  abstract latest(project: string): Team;
  /** 지금 팀에 있는 사람이 들어온 때예요. 나갔다가 다시 들어왔으면 다시 들어온 때예요. */
  abstract joinedAt(project: string, member: string): number;
}

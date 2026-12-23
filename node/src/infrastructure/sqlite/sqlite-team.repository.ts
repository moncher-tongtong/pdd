import type { Team } from '../../features/team/entities/team.entity.js';
import { TeamRepository } from '../../features/team/interfaces/team-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteTeamRepository extends TeamRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  add(team: Team, author: string): void {
    this.database.run(
      'INSERT INTO team (created_at, author, body) VALUES (?, ?, ?)',
      Date.now() / 1000,
      author,
      JSON.stringify(team),
    );
  }

  latest(): Team | undefined {
    const [row] = this.database.all('SELECT body FROM team ORDER BY id DESC LIMIT 1');
    return row && (JSON.parse(row.body as string) as Team);
  }
}

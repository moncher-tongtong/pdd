import type { Member, Team } from '../../features/team/entities/team.entity.js';
import { TeamRepository } from '../../features/team/interfaces/team-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

type Seat = Omit<Member, 'name' | 'email'>;

export class SqliteTeamRepository extends TeamRepository {
  constructor(private readonly database: SharedDatabase) {
    super();
  }

  add(project: string, { members, ...rules }: Team, author: string): void {
    const now = Date.now() / 1000;
    this.database.atomically(() => {
      for (const { id, name } of members)
        this.database.run(
          'INSERT OR IGNORE INTO person (id, created_at, name) VALUES (?, ?, ?)',
          id,
          now,
          name,
        );
      this.database.run(
        'INSERT INTO team (project_id, created_at, author, body) VALUES (?, ?, ?, ?)',
        project,
        now,
        author,
        JSON.stringify({
          ...rules,
          members: members.map(({ name: _name, email: _email, ...seat }): Seat => seat),
        }),
      );
    });
  }

  latest(project: string): Team {
    const [row] = this.database.all(
      'SELECT body FROM team WHERE project_id = ? ORDER BY id DESC LIMIT 1',
      project,
    );
    const { members, ...rules } = JSON.parse(row.body as string) as Omit<Team, 'members'> & {
      members: Seat[];
    };
    return { ...rules, members: members.map((seat) => this.member(seat)) };
  }

  private member(seat: Seat): Member {
    const [{ name, email }] = this.database.all('SELECT name, email FROM person WHERE id = ?', seat.id);
    return { ...seat, name: name as string, email: (email as string | null) ?? undefined };
  }
}

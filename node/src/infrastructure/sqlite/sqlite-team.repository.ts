import type { Member, Team } from '../../features/team/entities/team.entity.js';
import { TeamRepository } from '../../features/team/interfaces/team-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

type Seat = Omit<Member, 'name' | 'login'>;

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
          members: members.map(({ name: _name, login: _login, ...seat }): Seat => seat),
        }),
      );
      this.database.run('DELETE FROM project_member WHERE project_id = ?', project);
      for (const { id } of members)
        this.database.run('INSERT INTO project_member (project_id, person) VALUES (?, ?)', project, id);
      // 빠진 사람이 나중에 다시 들어와도, 이었던 Mac은 관리자가 다시 이을 때까지 일하지 않아요.
      this.database.run(
        `UPDATE project SET unlinked_at = ? WHERE id = ? AND unlinked_at IS NULL AND runner_person NOT IN (
           SELECT person FROM project_member WHERE project_id = project.id)`,
        now,
        project,
      );
      for (const table of ['member_runner', 'member_agent'])
        this.database.run(
          `DELETE FROM ${table} WHERE project_id = ? AND person NOT IN (
             SELECT person FROM project_member WHERE project_id = ${table}.project_id)`,
          project,
        );
    });
    this.database.tellOrganizationOf(project);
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

  joinedAt(project: string, member: string): number {
    const [row] = this.database.all(
      `SELECT MIN(created_at) AS joined_at FROM team WHERE project_id = ? AND id > (
         SELECT COALESCE(MAX(id), 0) FROM team WHERE project_id = ? AND NOT EXISTS (
           SELECT 1 FROM json_each(body, '$.members') WHERE value ->> 'id' = ?))`,
      project,
      project,
      member,
    );
    return row.joined_at as number;
  }

  private member(seat: Seat): Member {
    const [{ name, login }] = this.database.all('SELECT name, login FROM person WHERE id = ?', seat.id);
    return { ...seat, name: name as string, login: (login as string | null) ?? undefined };
  }
}

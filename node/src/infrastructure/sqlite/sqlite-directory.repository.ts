import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { filter, map } from 'rxjs';
import type { Observable } from 'rxjs';
import type {
  OldTeam,
  Organization,
  Project,
  Workspace,
} from '../../features/directory/entities/directory.entity.js';
import { DirectoryRepository } from '../../features/directory/interfaces/directory-repository.interface.js';
import type { Team } from '../../features/team/entities/team.entity.js';
import type { SharedDatabase } from './shared-database.js';
import { SqliteTeamRepository } from './sqlite-team.repository.js';

const now = (): number => Date.now() / 1000;

/** 바뀌어도 누가 어디에 들어가는지는 그대로인 표예요. */
const ELSEWHERE = ['session', 'invite'];

export class SqliteDirectoryRepository extends DirectoryRepository {
  readonly changes: Observable<void>;

  constructor(
    private readonly database: SharedDatabase,
    private readonly root: string,
  ) {
    super();
    this.changes = database.writes.pipe(
      filter((table) => !ELSEWHERE.includes(table)),
      map(() => undefined),
    );
  }

  atomically<Result>(work: () => Result): Result {
    return this.database.atomically(work);
  }

  organizations(): Organization[] {
    return this.database
      .all('SELECT * FROM organization ORDER BY created_at')
      .map(({ id, name }) => ({ id: id as string, name: (name as string | null) ?? undefined }));
  }

  addOrganization({ id, name }: Organization): void {
    this.database.run(
      'INSERT INTO organization (id, created_at, name) VALUES (?, ?, ?)',
      id,
      now(),
      name ?? null,
    );
  }

  workspaces(): Workspace[] {
    const members = this.database.all('SELECT * FROM workspace_member');
    return this.database
      .all('SELECT * FROM workspace ORDER BY created_at')
      .map(({ id, organization_id, name }) => ({
        id: id as string,
        organization: organization_id as string,
        name: (name as string | null) ?? undefined,
        members: members
          .filter(({ workspace_id }) => workspace_id === id)
          .map(({ person, manages }) => ({ id: person as string, manages: manages === 1 })),
      }));
  }

  addWorkspace({ id, organization, name, members }: Workspace): void {
    this.atomically(() => {
      this.database.run(
        'INSERT INTO workspace (id, organization_id, created_at, name) VALUES (?, ?, ?, ?)',
        id,
        organization,
        now(),
        name ?? null,
      );
      for (const member of members)
        this.database.run(
          'INSERT INTO workspace_member (workspace_id, person, manages) VALUES (?, ?, ?)',
          id,
          member.id,
          Number(member.manages),
        );
    });
  }

  projects(): Project[] {
    return this.database.all('SELECT * FROM project ORDER BY created_at').map((row) => ({
      id: row.id as string,
      workspace: row.workspace_id as string,
      name: row.name as string,
      folder: row.folder as string,
      dataName: row.data as string,
      private: row.private === 1,
    }));
  }

  keepProject(project: Project): void {
    this.database.run(
      `INSERT INTO project (id, workspace_id, created_at, name, folder, data, private) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET folder = excluded.folder`,
      project.id,
      project.workspace,
      now(),
      project.name,
      project.folder,
      project.dataName,
      Number(project.private),
    );
  }

  isSeated(person: string): boolean {
    return (
      this.database.all('SELECT 1 FROM workspace_member WHERE person = ?', person).length > 0 ||
      this.teamsWith(person).length > 0
    );
  }

  handOver(from: string, to: string): void {
    const teams = new SqliteTeamRepository(this.database);
    this.atomically(() => {
      for (const project of this.teamsWith(from)) {
        const team = teams.latest(project);
        const given = team.members.find(({ id }) => id === from)!;
        const own = team.members.find(({ id }) => id === to);
        const seat = { ...given, id: to, roles: [...new Set([...given.roles, ...(own?.roles ?? [])])] };
        const others = team.members.filter((member) => member !== own);
        teams.add(
          project,
          { ...team, members: others.map((member) => (member === given ? seat : member)) },
          to,
        );
      }
      this.database.run('UPDATE OR IGNORE workspace_member SET person = ? WHERE person = ?', to, from);
      this.database.run('DELETE FROM workspace_member WHERE person = ?', from);
      this.database.run('DELETE FROM invite WHERE person = ?', from);
    });
  }

  oldTeam(data: string): OldTeam | undefined {
    const path = join(this.root, data, 'pdd.db');
    if (!existsSync(path)) return undefined;
    const old = new DatabaseSync(path, { readOnly: true });
    try {
      const tables = old
        .prepare('SELECT name FROM sqlite_schema')
        .all()
        .map(({ name }) => name);
      if (!tables.includes('team')) return undefined;
      const row = old.prepare('SELECT body FROM team ORDER BY id DESC LIMIT 1').get();
      const passwords = tables.includes('account')
        ? old.prepare('SELECT member AS person, password FROM account').all()
        : [];
      return (
        row && {
          team: JSON.parse(row.body as string) as Team,
          passwords: passwords as OldTeam['passwords'],
        }
      );
    } finally {
      old.close();
    }
  }

  /** 지금 이 사람이 들어가 있는 프로젝트예요. */
  private teamsWith(person: string): string[] {
    return this.database
      .all(
        `SELECT project_id FROM team, json_each(body, '$.members') AS seat
           WHERE team.id IN (SELECT max(id) FROM team GROUP BY project_id) AND seat.value ->> 'id' = ?`,
        person,
      )
      .map(({ project_id }) => project_id as string);
  }
}

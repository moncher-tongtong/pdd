import type { Runner } from '../../features/runner/entities/runner.entity.js';
import { RunnerRepository } from '../../features/runner/interfaces/runner-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

/** 사람마다 자기 일을 시킬 Mac이에요. 프로젝트의 Mac은 그 주인의 일도 하고, `leads`가 1이에요. */
const LINK = `(
  SELECT id AS project_id, runner_person AS person, runner_id, 1 AS leads FROM project WHERE unlinked_at IS NULL
  UNION ALL
  SELECT project_id, person, runner_id, 0 FROM member_runner
) AS link`;

/** 보관하지 않았고, 조직이 멈추지 않았고, 그 Mac을 이은 사람이 아직 들어가 있는 프로젝트예요. */
const LINKED = `
  runner JOIN ${LINK} ON link.person = runner.person AND link.runner_id = runner.id
    JOIN project ON project.id = link.project_id AND archived_at IS NULL AND (leads OR repository IS NOT NULL)
    JOIN project_member ON project_member.project_id = project.id AND project_member.person = runner.person
    JOIN workspace ON workspace.id = workspace_id
    JOIN organization ON organization.id = organization_id AND suspended_at IS NULL
`;

export class SqliteRunnerRepository extends RunnerRepository {
  constructor(private readonly database: SharedDatabase) {
    super();
  }

  keep({ person, id, name }: Runner, { token, session }: { token: string; session: string }): void {
    this.database.run(
      `INSERT INTO runner (person, id, name, token_hash, session_hash) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (person, id) DO UPDATE
         SET name = excluded.name, token_hash = excluded.token_hash, session_hash = excluded.session_hash`,
      person,
      id,
      name,
      token,
      session,
    );
  }

  find(person: string, id: string): Runner | undefined {
    return runnerIn(this.database.all('SELECT * FROM runner WHERE person = ? AND id = ?', person, id));
  }

  withToken(hash: string): Runner | undefined {
    return runnerIn(
      this.database.all(
        `SELECT runner.* FROM runner JOIN session ON session.hash = session_hash
           WHERE token_hash = ? AND expires_at >= ?`,
        hash,
        Date.now() / 1000,
      ),
    );
  }

  linked(
    project: string,
    person?: string,
  ): (Runner & { signedIn: boolean; repository?: string }) | undefined {
    const rows = this.database.all(
      `SELECT runner.*, expires_at, repository FROM ${LINKED} LEFT JOIN session ON session.hash = session_hash
         WHERE project.id = ? AND iif(? IS NULL OR repository IS NULL, leads, runner.person = ?)
         ORDER BY leads DESC LIMIT 1`,
      project,
      person ?? null,
      person ?? null,
    );
    const runner = runnerIn(rows);
    return (
      runner && {
        ...runner,
        signedIn: ((rows[0].expires_at as number | null) ?? 0) >= Date.now() / 1000,
        repository: (rows[0].repository as string | null) ?? undefined,
      }
    );
  }

  join(project: string, { person, id }: Pick<Runner, 'person' | 'id'>): void {
    this.database.run(
      'INSERT OR REPLACE INTO member_runner (project_id, person, runner_id) VALUES (?, ?, ?)',
      project,
      person,
      id,
    );
    this.database.tellOrganizationOf(project);
  }

  leave(project: string, person: string): void {
    this.database.run('DELETE FROM member_runner WHERE project_id = ? AND person = ?', project, person);
    this.database.tellOrganizationOf(project);
  }

  projectsOf({ person, id }: Runner): string[] {
    return this.database
      .all(
        `SELECT DISTINCT project.id FROM ${LINKED} WHERE runner.person = ? AND runner.id = ? ORDER BY project.rowid`,
        person,
        id,
      )
      .map((row) => row.id as string);
  }
}

const runnerIn = ([row]: ReturnType<SharedDatabase['all']>): Runner | undefined =>
  row && { person: row.person as string, id: row.id as string, name: row.name as string };

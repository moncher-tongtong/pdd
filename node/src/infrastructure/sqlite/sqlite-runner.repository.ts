import type { Runner } from '../../features/runner/entities/runner.entity.js';
import { RunnerRepository } from '../../features/runner/interfaces/runner-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

/** 보관하거나 Mac을 끊지 않았고, 조직이 멈추지 않았고, 그 Mac을 이은 사람이 아직 들어가 있는 프로젝트예요. */
const LINKED = `
  runner JOIN project ON runner_person = runner.person AND runner_id = runner.id
      AND archived_at IS NULL AND unlinked_at IS NULL
    JOIN project_member ON project_id = project.id AND project_member.person = runner.person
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

  linked(project: string): (Runner & { signedIn: boolean }) | undefined {
    const rows = this.database.all(
      `SELECT runner.*, expires_at FROM ${LINKED} LEFT JOIN session ON session.hash = session_hash
         WHERE project.id = ?`,
      project,
    );
    const runner = runnerIn(rows);
    return (
      runner && { ...runner, signedIn: ((rows[0].expires_at as number | null) ?? 0) >= Date.now() / 1000 }
    );
  }

  projectsOf({ person, id }: Runner): string[] {
    return this.database
      .all(
        `SELECT project.id FROM ${LINKED} WHERE runner.person = ? AND runner.id = ? ORDER BY project.rowid`,
        person,
        id,
      )
      .map((row) => row.id as string);
  }
}

const runnerIn = ([row]: ReturnType<SharedDatabase['all']>): Runner | undefined =>
  row && { person: row.person as string, id: row.id as string, name: row.name as string };

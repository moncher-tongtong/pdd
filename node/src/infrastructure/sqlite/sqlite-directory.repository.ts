import type { Observable } from 'rxjs';
import type {
  Chief,
  Organization,
  Project,
  Workspace,
} from '../../features/directory/entities/directory.entity.js';
import { DirectoryRepository } from '../../features/directory/interfaces/directory-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';
import { SqliteTeamRepository } from './sqlite-team.repository.js';

const now = (): number => Date.now() / 1000;

export class SqliteDirectoryRepository extends DirectoryRepository {
  readonly changes: Observable<string>;

  constructor(private readonly database: SharedDatabase) {
    super();
    this.changes = database.changes;
  }

  atomically<Result>(work: () => Result): Result {
    return this.database.atomically(work);
  }

  isSeated(person: string): boolean {
    return this.database.organizationsOf(person).length > 0;
  }

  handOver(from: string, to: string): void {
    const teams = new SqliteTeamRepository(this.database);
    const organizations = this.database.organizationsOf(from);
    this.atomically(() => {
      for (const { id: project } of this.projectsOf(from)) {
        const team = teams.latest(project);
        const given = team.members.find(({ id }) => id === from)!;
        const own = team.members.find(({ id }) => id === to);
        const seat = {
          id: to,
          name: given.name,
          roles: [...new Set([...given.roles, ...(own?.roles ?? [])])],
          manages: given.manages || own?.manages === true,
        };
        const others = team.members.filter((member) => member !== own);
        teams.add(
          project,
          { ...team, members: others.map((member) => (member === given ? seat : member)) },
          to,
        );
      }
      this.database.run(
        `INSERT INTO workspace_member (workspace_id, person, manages)
           SELECT workspace_id, ?, manages FROM workspace_member WHERE person = ?
           ON CONFLICT DO UPDATE SET manages = max(manages, excluded.manages)`,
        to,
        from,
      );
      this.database.run('DELETE FROM workspace_member WHERE person = ?', from);
      this.database.run(
        `INSERT OR IGNORE INTO organization_manager (organization_id, person)
           SELECT organization_id, ? FROM organization_manager WHERE person = ?`,
        to,
        from,
      );
      this.database.run('DELETE FROM organization_manager WHERE person = ?', from);
      this.database.run(
        `INSERT OR IGNORE INTO organization_chief (organization_id, role, person)
           SELECT organization_id, role, ? FROM organization_chief WHERE person = ?`,
        to,
        from,
      );
      this.database.run('DELETE FROM organization_chief WHERE person = ?', from);
      this.database.run('DELETE FROM invite WHERE person = ?', from);
    });
    for (const organization of organizations) this.database.changes.next(organization);
  }

  organization(id: string): Organization | undefined {
    const [row] = this.database.all('SELECT name FROM organization WHERE id = ?', id);
    return (
      row && {
        id,
        name: row.name as string,
        managers: this.database
          .all('SELECT person FROM organization_manager WHERE organization_id = ? ORDER BY rowid', id)
          .map(({ person }) => person as string),
        chiefs: this.database
          .all('SELECT role, person FROM organization_chief WHERE organization_id = ? ORDER BY rowid', id)
          .map(({ role, person }) => ({ role, person }) as Chief),
      }
    );
  }

  isSuspended(organization: string): boolean {
    const sql = 'SELECT 1 FROM organization WHERE id = ? AND suspended_at IS NOT NULL';
    return this.database.all(sql, organization).length > 0;
  }

  organizationsOf(person: string): Organization[] {
    return this.database.organizationsOf(person).map((id) => this.organization(id)!);
  }

  addOrganization({ id, name, ...people }: Organization): void {
    this.atomically(() => {
      this.database.run('INSERT INTO organization (id, created_at, name) VALUES (?, ?, ?)', id, now(), name);
      this.appoint(id, people);
    });
    this.database.changes.next(id);
  }

  keepOrganization({ id, name, ...people }: Organization): void {
    this.atomically(() => {
      this.database.run('UPDATE organization SET name = ? WHERE id = ?', name, id);
      this.database.run('DELETE FROM organization_manager WHERE organization_id = ?', id);
      this.database.run('DELETE FROM organization_chief WHERE organization_id = ?', id);
      this.appoint(id, people);
    });
    this.database.changes.next(id);
  }

  workspace(id: string): Workspace | undefined {
    return this.workspacesWhere('id = ?', id).at(0);
  }

  workspaceOf(project: string): Workspace {
    return this.workspacesWhere('id = (SELECT workspace_id FROM project WHERE id = ?)', project)[0];
  }

  workspacesOf(person: string): Workspace[] {
    return this.workspacesWhere('id IN (SELECT workspace_id FROM workspace_member WHERE person = ?)', person);
  }

  workspacesIn(organization: string): Workspace[] {
    return this.workspacesWhere('organization_id = ?', organization);
  }

  addWorkspace({ id, organization, name, members }: Workspace): void {
    this.atomically(() => {
      this.database.run(
        'INSERT INTO workspace (id, organization_id, created_at, name) VALUES (?, ?, ?, ?)',
        id,
        organization,
        now(),
        name,
      );
      this.seat(id, members);
    });
    this.database.changes.next(organization);
  }

  keepWorkspace({ id, organization, name, members }: Workspace): void {
    this.atomically(() => {
      this.database.run('UPDATE workspace SET name = ? WHERE id = ?', name, id);
      this.database.run('DELETE FROM workspace_member WHERE workspace_id = ?', id);
      this.seat(id, members);
    });
    this.database.changes.next(organization);
  }

  project(id: string): Project | undefined {
    return this.projectsWhere('id = ?', id).at(0);
  }

  projectsOf(person: string): Project[] {
    return this.projectsWhere('id IN (SELECT project_id FROM project_member WHERE person = ?)', person);
  }

  projectsIn(workspace: string): Project[] {
    return this.projectsWhere('workspace_id = ?', workspace);
  }

  addProject(project: Project): void {
    this.database.run(
      `INSERT INTO project (id, workspace_id, created_at, name, private, runner_person, runner_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      project.id,
      project.workspace,
      now(),
      project.name,
      Number(project.private),
      project.runner?.person ?? null,
      project.runner?.id ?? null,
    );
    this.database.tellOrganizationOf(project.id);
  }

  keepProject(project: Project): void {
    this.database.run(
      `UPDATE project SET workspace_id = ?, name = ?, private = ?, archived_at = ?, runner_person = ?, runner_id = ?,
         unlinked_at = ?, repository = ?, map_synced_at = ? WHERE id = ?`,
      project.workspace,
      project.name,
      Number(project.private),
      project.archivedAt ?? null,
      project.runner?.person ?? null,
      project.runner?.id ?? null,
      project.unlinkedAt ?? null,
      project.repository ?? null,
      project.mapSyncedAt ?? null,
      project.id,
    );
    this.database.tellOrganizationOf(project.id);
  }

  private appoint(
    organization: string,
    { managers, chiefs }: Pick<Organization, 'managers' | 'chiefs'>,
  ): void {
    for (const person of managers)
      this.database.run(
        'INSERT INTO organization_manager (organization_id, person) VALUES (?, ?)',
        organization,
        person,
      );
    for (const { role, person } of chiefs)
      this.database.run(
        'INSERT INTO organization_chief (organization_id, role, person) VALUES (?, ?, ?)',
        organization,
        role,
        person,
      );
  }

  private seat(workspace: string, members: Workspace['members']): void {
    for (const { id, manages } of members)
      this.database.run(
        'INSERT INTO workspace_member (workspace_id, person, manages) VALUES (?, ?, ?)',
        workspace,
        id,
        Number(manages),
      );
  }

  private workspacesWhere(condition: string, value: string): Workspace[] {
    return this.database
      .all(`SELECT * FROM workspace WHERE ${condition} ORDER BY created_at, rowid`, value)
      .map(({ id, organization_id, name }) => ({
        id: id as string,
        organization: organization_id as string,
        name: name as string,
        members: this.database
          .all('SELECT person, manages FROM workspace_member WHERE workspace_id = ? ORDER BY rowid', id)
          .map(({ person, manages }) => ({ id: person as string, manages: manages === 1 })),
      }));
  }

  /** 보관한 것까지예요. */
  private projectsWhere(condition: string, value: string): Project[] {
    return this.database
      .all(`SELECT * FROM project WHERE ${condition} ORDER BY created_at, rowid`, value)
      .map((row) => ({
        id: row.id as string,
        workspace: row.workspace_id as string,
        name: row.name as string,
        private: row.private === 1,
        archivedAt: (row.archived_at as number | null) ?? undefined,
        runner:
          row.runner_id === null
            ? undefined
            : { person: row.runner_person as string, id: row.runner_id as string },
        unlinkedAt: (row.unlinked_at as number | null) ?? undefined,
        repository: (row.repository as string | null) ?? undefined,
        mapSyncedAt: (row.map_synced_at as number | null) ?? undefined,
      }));
  }
}

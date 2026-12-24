import type { DatabaseSync } from 'node:sqlite';
import { Subject } from 'rxjs';
import { SqliteDatabase } from './sqlite-database.js';

/**
 * `team`에는 팀을 바꿀 때마다 한 줄씩 쌓고, 가장 나중 것이 지금의 팀이에요.
 *
 * `project_member`는 지금의 팀에 있는 사람이에요. 팀을 쌓을 때마다 다시 적어서, 사람으로 프로젝트를 바로 찾아요.
 */
const SHARED_TABLES = `
  CREATE TABLE IF NOT EXISTS person (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    github_id INTEGER UNIQUE,
    login TEXT,
    name TEXT NOT NULL,
    CHECK ((github_id IS NULL) = (login IS NULL))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sign_in (
    hash TEXT PRIMARY KEY,
    person TEXT NOT NULL REFERENCES person (id),
    challenge TEXT NOT NULL,
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS session (
    hash TEXT PRIMARY KEY,
    person TEXT NOT NULL REFERENCES person (id),
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS invite (
    person TEXT PRIMARY KEY REFERENCES person (id),
    hash TEXT NOT NULL UNIQUE,
    inviter TEXT NOT NULL REFERENCES person (id),
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS organization (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    name TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS organization_manager (
    organization_id TEXT NOT NULL REFERENCES organization (id),
    person TEXT NOT NULL REFERENCES person (id),
    PRIMARY KEY (organization_id, person)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS workspace (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL REFERENCES organization (id),
    created_at REAL NOT NULL,
    name TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS workspace_member (
    workspace_id TEXT NOT NULL REFERENCES workspace (id),
    person TEXT NOT NULL REFERENCES person (id),
    manages INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, person)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS runner (
    person TEXT NOT NULL REFERENCES person (id),
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    session_hash TEXT REFERENCES session (hash) ON DELETE SET NULL,
    PRIMARY KEY (person, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS project (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace (id),
    created_at REAL NOT NULL,
    name TEXT NOT NULL,
    private INTEGER NOT NULL,
    archived_at REAL,
    runner_person TEXT,
    runner_id TEXT,
    unlinked_at REAL,
    FOREIGN KEY (runner_person, runner_id) REFERENCES runner (person, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS team (
    id INTEGER PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES project (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL REFERENCES person (id),
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS project_member (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL REFERENCES person (id),
    PRIMARY KEY (project_id, person)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS mute (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL REFERENCES person (id),
    removed_at REAL,
    PRIMARY KEY (project_id, person)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS team_project ON team (project_id);
  CREATE INDEX IF NOT EXISTS session_person ON session (person);
  CREATE INDEX IF NOT EXISTS workspace_organization ON workspace (organization_id);
  CREATE INDEX IF NOT EXISTS project_workspace ON project (workspace_id);
  CREATE INDEX IF NOT EXISTS project_runner ON project (runner_person, runner_id);
  CREATE INDEX IF NOT EXISTS runner_session ON runner (session_hash);
  CREATE INDEX IF NOT EXISTS workspace_member_person ON workspace_member (person);
  CREATE INDEX IF NOT EXISTS project_member_person ON project_member (person);
  CREATE INDEX IF NOT EXISTS organization_manager_person ON organization_manager (person);
`;

/** 이 서버를 쓰는 사람과, 조직부터 프로젝트까지 누가 어디에 들어가는지를 두는 파일이에요. */
export class SharedDatabase extends SqliteDatabase {
  /** 거기 있는 사람이 보는 것이 바뀐 조직의 id예요. */
  readonly changes = new Subject<string>();
  /** 알림을 끄거나 켠 사람의 id예요. */
  readonly mutes = new Subject<string>();

  /** 이 사람이 다루거나, 워크스페이스나 프로젝트에 들어가 있는 조직의 id예요. */
  organizationsOf(person: string): string[] {
    return this.all(
      `SELECT id FROM organization WHERE id IN (
         SELECT organization_id FROM organization_manager WHERE person = ?
         UNION SELECT organization_id FROM workspace JOIN workspace_member ON workspace_id = workspace.id
           WHERE person = ?
         UNION SELECT organization_id FROM workspace JOIN project ON workspace_id = workspace.id
           JOIN project_member ON project_id = project.id WHERE person = ?
       ) ORDER BY created_at, rowid`,
      person,
      person,
      person,
    ).map(({ id }) => id as string);
  }

  /** 이 프로젝트가 있는 조직에 알려요. */
  tellOrganizationOf(project: string): void {
    const [{ organization_id }] = this.all(
      'SELECT organization_id FROM workspace JOIN project ON workspace_id = workspace.id WHERE project.id = ?',
      project,
    );
    this.changes.next(organization_id as string);
  }

  /** 이 사람이 있는 조직마다 알려요. */
  tellOrganizationsOf(person: string): void {
    for (const organization of this.organizationsOf(person)) this.changes.next(organization);
  }

  protected prepare(connection: DatabaseSync): void {
    connection.exec(SHARED_TABLES);
  }
}

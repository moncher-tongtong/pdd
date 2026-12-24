import type { DatabaseSync } from 'node:sqlite';
import { SqliteDatabase } from './sqlite-database.js';

/** `team`에는 팀을 바꿀 때마다 한 줄씩 쌓고, 가장 나중 것이 지금의 팀이에요. */
export const SHARED_TABLES = `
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
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS organization (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    name TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS workspace (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL REFERENCES organization (id),
    created_at REAL NOT NULL,
    name TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS workspace_member (
    workspace_id TEXT NOT NULL REFERENCES workspace (id),
    person TEXT NOT NULL REFERENCES person (id),
    manages INTEGER NOT NULL,
    PRIMARY KEY (workspace_id, person)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS project (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspace (id),
    created_at REAL NOT NULL,
    name TEXT NOT NULL,
    folder TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL UNIQUE COLLATE NOCASE,
    private INTEGER NOT NULL,
    archived_at REAL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS team (
    id INTEGER PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES project (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL REFERENCES person (id),
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS mute (
    project_id TEXT NOT NULL REFERENCES project (id),
    person TEXT NOT NULL REFERENCES person (id),
    removed_at REAL,
    PRIMARY KEY (project_id, person)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS team_project ON team (project_id);
  CREATE INDEX IF NOT EXISTS session_person ON session (person);
`;

/** 이 서버를 쓰는 사람과, 조직부터 프로젝트까지 누가 어디에 들어가는지를 두는 파일이에요. */
export class SharedDatabase extends SqliteDatabase {
  protected prepare(connection: DatabaseSync): void {
    connection.exec(SHARED_TABLES);
  }
}

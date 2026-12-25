import type { DatabaseSync, SQLInputValue, SQLOutputValue } from 'node:sqlite';
import { Subject } from 'rxjs';
import { migrate, SqliteDatabase } from './sqlite-database.js';

/**
 * 프로젝트의 표를 만들고 고친 차례예요. 내보낸 것은 고치지 않고 뒤에 더해요.
 *
 * 색인은 요청 하나에 딸린 것을 찾을 때 표를 다 읽지 않게 해요. `build_waiting`은 한 요청이 차례를 두 번 기다리지 못하게,
 * `release_current`는 앱끼리, 서버끼리 두 배포가 함께 가지 못하게도 해요.
 */
export const PROJECT_MIGRATIONS = [
  `
  CREATE TABLE idea (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    label TEXT NOT NULL,
    body TEXT NOT NULL,
    figma TEXT,
    place TEXT,
    confirmed_by TEXT,
    confirmed_at REAL
  ) STRICT;
  CREATE TABLE idea_opinion (
    id INTEGER PRIMARY KEY,
    idea_id TEXT NOT NULL REFERENCES idea (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    text TEXT NOT NULL,
    dropped INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE idea_participant (
    idea_id TEXT NOT NULL REFERENCES idea (id),
    member TEXT NOT NULL,
    created_at REAL NOT NULL,
    PRIMARY KEY (idea_id, member)
  ) STRICT;
  CREATE TABLE idea_summary (
    id INTEGER PRIMARY KEY,
    idea_id TEXT NOT NULL REFERENCES idea (id),
    created_at REAL NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE feature_request (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    label TEXT NOT NULL,
    idea TEXT NOT NULL,
    figma TEXT,
    deploy_now INTEGER NOT NULL,
    direct INTEGER NOT NULL,
    author TEXT NOT NULL,
    participants TEXT NOT NULL,
    place TEXT
  ) STRICT;
  CREATE TABLE chat_message (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    member TEXT,
    text TEXT NOT NULL
  ) STRICT;
  CREATE TABLE chat_session (
    request_id TEXT PRIMARY KEY REFERENCES feature_request (id),
    session TEXT,
    agent TEXT NOT NULL
  ) STRICT;
  CREATE TABLE prd (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    created_at REAL NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE prd_writing (
    request_id TEXT PRIMARY KEY REFERENCES feature_request (id)
  ) STRICT;
  CREATE TABLE task (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    ask TEXT,
    reason TEXT,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    prd_id INTEGER NOT NULL REFERENCES prd (id),
    created_at REAL NOT NULL,
    state TEXT NOT NULL,
    votes TEXT NOT NULL
  ) STRICT;
  CREATE TABLE build (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    prd_id INTEGER NOT NULL REFERENCES prd (id),
    created_at REAL NOT NULL,
    finished_at REAL,
    problem TEXT,
    held TEXT,
    merged_at REAL,
    base TEXT,
    head TEXT,
    unfixed TEXT,
    wanted TEXT,
    merges INTEGER NOT NULL DEFAULT 0,
    started_at REAL
  ) STRICT;
  CREATE TABLE build_step (
    id INTEGER PRIMARY KEY,
    build_id INTEGER NOT NULL REFERENCES build (id),
    created_at REAL NOT NULL,
    kind TEXT NOT NULL,
    text TEXT NOT NULL,
    detail TEXT
  ) STRICT;
  CREATE TABLE build_change (
    request_id TEXT PRIMARY KEY REFERENCES feature_request (id),
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE build_shot (
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    rule TEXT NOT NULL,
    image BLOB NOT NULL,
    PRIMARY KEY (request_id, rule)
  ) STRICT;
  CREATE TABLE scan (
    kind TEXT PRIMARY KEY,
    received_at REAL NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE agent_choice (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    agent TEXT NOT NULL
  ) STRICT;
  CREATE TABLE release (
    id INTEGER PRIMARY KEY,
    version TEXT NOT NULL,
    build TEXT NOT NULL,
    head TEXT NOT NULL,
    stage TEXT NOT NULL,
    staged_at REAL NOT NULL,
    problem TEXT,
    released_at REAL
  ) STRICT;
  CREATE TABLE release_item (
    build_id INTEGER PRIMARY KEY REFERENCES build (id),
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    created_at REAL NOT NULL,
    author TEXT,
    carried INTEGER NOT NULL DEFAULT 0,
    release_id INTEGER REFERENCES release (id)
  ) STRICT;
  CREATE TABLE release_look (
    id INTEGER PRIMARY KEY,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE release_setting (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE INDEX idea_opinion_idea ON idea_opinion (idea_id);
  CREATE INDEX idea_summary_idea ON idea_summary (idea_id);
  CREATE INDEX chat_message_request ON chat_message (request_id);
  CREATE INDEX prd_request ON prd (request_id);
  CREATE INDEX task_request ON task (request_id);
  CREATE INDEX build_request ON build (request_id);
  CREATE UNIQUE INDEX build_waiting ON build (request_id) WHERE started_at IS NULL;
  CREATE INDEX build_step_build ON build_step (build_id);
  CREATE INDEX release_item_release ON release_item (release_id);
  CREATE UNIQUE INDEX release_current ON release ((released_at IS NULL)) WHERE released_at IS NULL;
`,
  `
  ALTER TABLE build ADD COLUMN server_only INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE release ADD COLUMN lane TEXT NOT NULL DEFAULT 'app';
  DROP INDEX release_current;
  CREATE UNIQUE INDEX release_current ON release (lane) WHERE released_at IS NULL;
  CREATE TABLE release_server (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    head TEXT NOT NULL,
    url TEXT NOT NULL,
    api TEXT NOT NULL
  ) STRICT;
`,
  `
  ALTER TABLE task ADD COLUMN hosting TEXT;
  ALTER TABLE build ADD COLUMN hosting TEXT;
`,
  `
  CREATE TABLE removed_request (
    id TEXT PRIMARY KEY,
    removed_at REAL NOT NULL
  ) STRICT;
`,
  `
  ALTER TABLE build ADD COLUMN pull TEXT;
`,
  `
  ALTER TABLE chat_session ADD COLUMN seat TEXT;
  ALTER TABLE build ADD COLUMN person TEXT;
  ALTER TABLE build ADD COLUMN seat TEXT;
`,
  `
  CREATE TABLE agent_setting (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    job TEXT NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  INSERT INTO agent_setting (created_at, author, job, body)
    SELECT created_at, author, job.value, json_object('choice', json_object('agent', agent))
    FROM agent_choice, json_each('["idea", "chat", "prd", "build"]') AS job ORDER BY agent_choice.id;
  DROP TABLE agent_choice;
  ALTER TABLE chat_session ADD COLUMN options TEXT NOT NULL DEFAULT '{"guides":[]}';
  ALTER TABLE build ADD COLUMN assigned TEXT;
`,
  `
  ALTER TABLE task ADD COLUMN replaced TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE idea ADD COLUMN confirmed_roles TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE release_item ADD COLUMN roles TEXT NOT NULL DEFAULT '[]';
`,
];

/** 적는 말에서 바뀌는 표의 이름을 읽어요. */
const WRITES = /^\s*(?:INSERT(?: OR \w+)? INTO|UPDATE|DELETE FROM)\s+(\w+)/;

/** 프로젝트 하나의 일을 두는 파일이에요. */
export class ProjectDatabase extends SqliteDatabase {
  /** 적을 때마다 그 표의 이름을 알려요. */
  readonly writes = new Subject<string>();

  override run(sql: string, ...values: SQLInputValue[]): void {
    super.run(sql, ...values);
    this.tell(sql);
  }

  override all(sql: string, ...values: SQLInputValue[]): Record<string, SQLOutputValue>[] {
    const rows = super.all(sql, ...values);
    this.tell(sql);
    return rows;
  }

  private tell(sql: string): void {
    const table = WRITES.exec(sql)?.[1];
    if (table) this.writes.next(table);
  }

  protected prepare(connection: DatabaseSync): void {
    migrate(connection, PROJECT_MIGRATIONS);
  }
}

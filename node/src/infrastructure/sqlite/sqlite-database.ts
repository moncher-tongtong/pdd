import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue, SQLOutputValue } from 'node:sqlite';

const TABLES = `
  CREATE TABLE IF NOT EXISTS feature_request (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    label TEXT NOT NULL,
    idea TEXT NOT NULL,
    figma TEXT,
    deploy_now INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS chat_message (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    text TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS chat_session (
    request_id TEXT PRIMARY KEY REFERENCES feature_request (id),
    session TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS prd (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    created_at REAL NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS task (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    prd_id INTEGER NOT NULL REFERENCES prd (id),
    created_at REAL NOT NULL,
    state TEXT NOT NULL,
    votes TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS team (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
`;

/** 저장소들이 함께 쓰는 파일이에요. */
export class SqliteDatabase {
  private readonly connection: DatabaseSync;

  constructor(private readonly path: string) {
    this.connection = new DatabaseSync(path, { open: false });
  }

  run(sql: string, ...values: SQLInputValue[]): void {
    this.opened()
      .prepare(sql)
      .run(...values);
  }

  all(sql: string, ...values: SQLInputValue[]): Record<string, SQLOutputValue>[] {
    return this.opened()
      .prepare(sql)
      .all(...values);
  }

  /** `pdd check`처럼 저장하지 않는 명령은 파일을 만들지 않게 처음 쓸 때 열어요. */
  private opened(): DatabaseSync {
    if (!this.connection.isOpen) {
      mkdirSync(dirname(this.path), { recursive: true });
      this.connection.open();
      this.connection.exec(TABLES);
    }
    return this.connection;
  }
}

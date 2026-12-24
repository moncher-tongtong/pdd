import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue, SQLOutputValue, StatementSync } from 'node:sqlite';
import { Subject } from 'rxjs';

export const TABLES = `
  CREATE TABLE IF NOT EXISTS idea (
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
  CREATE TABLE IF NOT EXISTS idea_opinion (
    id INTEGER PRIMARY KEY,
    idea_id TEXT NOT NULL REFERENCES idea (id),
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    text TEXT NOT NULL,
    dropped INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS idea_participant (
    idea_id TEXT NOT NULL REFERENCES idea (id),
    member TEXT NOT NULL,
    created_at REAL NOT NULL,
    PRIMARY KEY (idea_id, member)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS idea_summary (
    id INTEGER PRIMARY KEY,
    idea_id TEXT NOT NULL REFERENCES idea (id),
    created_at REAL NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS feature_request (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    label TEXT NOT NULL,
    idea TEXT NOT NULL,
    figma TEXT,
    deploy_now INTEGER NOT NULL,
    direct INTEGER NOT NULL DEFAULT 0,
    author TEXT NOT NULL DEFAULT 'owner',
    participants TEXT NOT NULL DEFAULT '["owner"]',
    place TEXT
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
    session TEXT,
    agent TEXT NOT NULL DEFAULT 'claude'
  ) STRICT;
  CREATE TABLE IF NOT EXISTS prd (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    created_at REAL NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS prd_writing (
    request_id TEXT PRIMARY KEY REFERENCES feature_request (id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS task (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    ask TEXT,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    prd_id INTEGER NOT NULL REFERENCES prd (id),
    created_at REAL NOT NULL,
    state TEXT NOT NULL,
    votes TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS build (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES feature_request (id),
    prd_id INTEGER NOT NULL REFERENCES prd (id),
    created_at REAL NOT NULL,
    finished_at REAL,
    problem TEXT,
    held TEXT,
    merged_at REAL,
    base TEXT,
    head TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS build_step (
    id INTEGER PRIMARY KEY,
    build_id INTEGER NOT NULL REFERENCES build (id),
    created_at REAL NOT NULL,
    kind TEXT NOT NULL,
    text TEXT NOT NULL,
    detail TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS team (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    body TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS agent_choice (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    agent TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS account (
    member TEXT PRIMARY KEY,
    password TEXT NOT NULL,
    created_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS session (
    hash TEXT PRIMARY KEY,
    member TEXT NOT NULL,
    expires_at REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS invite (
    member TEXT PRIMARY KEY,
    hash TEXT NOT NULL UNIQUE,
    expires_at REAL NOT NULL
  ) STRICT;
`;

/** 요청 하나에 딸린 것을 찾을 때 표를 다 읽지 않게 해요. */
const INDEXES = `
  CREATE INDEX IF NOT EXISTS idea_opinion_idea ON idea_opinion (idea_id);
  CREATE INDEX IF NOT EXISTS idea_summary_idea ON idea_summary (idea_id);
  CREATE INDEX IF NOT EXISTS chat_message_request ON chat_message (request_id);
  CREATE INDEX IF NOT EXISTS prd_request ON prd (request_id);
  CREATE INDEX IF NOT EXISTS task_request ON task (request_id);
  CREATE INDEX IF NOT EXISTS build_request ON build (request_id);
  CREATE INDEX IF NOT EXISTS build_step_build ON build_step (build_id);
`;

/** 적는 말에서 바뀌는 표의 이름을 읽어요. */
const WRITES = /^\s*(?:INSERT(?: OR \w+)? INTO|UPDATE|DELETE FROM)\s+(\w+)/;

/** 셀 행동을 꼭 정하게 하기 전에 확정했거나 확정을 받던 PRD예요. 사람들이 이미 본 것이라 다시 정하게 하지 않아요. */
const CONFIRMED_WITHOUT_EVENTS = `
  UPDATE prd SET body = json_set(body, '$.uncounted', '셀 행동을 꼭 정하기 전에 확정을 올렸어요.')
    WHERE json_array_length(body, '$.events') = 0 AND json_extract(body, '$.uncounted') IS NULL
      AND id IN (SELECT prd_id FROM task WHERE kind = 'prd' AND state IN ('waiting', 'approved'));
`;

/** 표를 만든 뒤에 더한 칸이에요. 앞서 만든 파일에는 없어서 열 때 더해요. */
const ADDED = [
  ['task', 'ask', 'TEXT'],
  ['idea', 'place', 'TEXT'],
  ['build', 'held', 'TEXT'],
  ['build', 'merged_at', 'REAL'],
  ['build', 'base', 'TEXT'],
  ['build', 'head', 'TEXT'],
  ['idea_opinion', 'dropped', 'INTEGER NOT NULL DEFAULT 0'],
  ['feature_request', 'direct', 'INTEGER NOT NULL DEFAULT 0'],
  ['feature_request', 'author', "TEXT NOT NULL DEFAULT 'owner'"],
  ['feature_request', 'participants', `TEXT NOT NULL DEFAULT '["owner"]'`],
  ['feature_request', 'place', 'TEXT'],
  ['chat_message', 'name', 'TEXT'],
  ['chat_session', 'agent', "TEXT NOT NULL DEFAULT 'claude'"],
  ['chat_message', 'member', 'TEXT'],
] as const;

/** 저장소들이 함께 쓰는 파일이에요. */
export class SqliteDatabase {
  /** 적을 때마다 그 표의 이름을 알려요. */
  readonly writes = new Subject<string>();

  private readonly connection: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();

  constructor(private readonly path: string) {
    this.connection = new DatabaseSync(path, { open: false, timeout: 5000 });
  }

  run(sql: string, ...values: SQLInputValue[]): void {
    this.statement(sql).run(...values);
    this.tell(sql);
  }

  all(sql: string, ...values: SQLInputValue[]): Record<string, SQLOutputValue>[] {
    const rows = this.statement(sql).all(...values);
    this.tell(sql);
    return rows;
  }

  /** 하나라도 실패하면 모두 없던 일로 해요. */
  atomically(work: () => void): void {
    this.run('BEGIN');
    try {
      work();
      this.run('COMMIT');
    } catch (error) {
      this.run('ROLLBACK');
      throw error;
    }
  }

  private tell(sql: string): void {
    const table = WRITES.exec(sql)?.[1];
    if (table) this.writes.next(table);
  }

  private statement(sql: string): StatementSync {
    const connection = this.opened();
    const kept = this.statements.get(sql) ?? connection.prepare(sql);
    this.statements.set(sql, kept);
    return kept;
  }

  /** `pdd check`처럼 저장하지 않는 명령은 파일을 만들지 않게 처음 쓸 때 열어요. */
  private opened(): DatabaseSync {
    if (!this.connection.isOpen) {
      mkdirSync(dirname(this.path), { recursive: true });
      this.connection.open();
      // 나눈 이야기와 비밀번호의 해시가 있어서 이 컴퓨터의 다른 사용자는 읽지 못하게 해요.
      if (this.path !== ':memory:') chmodSync(this.path, 0o600);
      // 서버가 적는 동안에도 `pdd invite` 같은 명령이 읽고, 답을 쓰는 동안 잇달아 적어도 기다리지 않아요.
      this.connection.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
      this.connection.exec(TABLES + INDEXES + CONFIRMED_WITHOUT_EVENTS);
      for (const [table, column, type] of ADDED) {
        if (!this.has(table, column))
          this.connection.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      }
      // 정리가 의견을 읽던 때의 칸이에요. 비워 둘 수 없는 칸이라 남겨 두면 새 정리를 적지 못해요.
      if (this.has('idea_summary', 'opinions'))
        this.connection.exec('ALTER TABLE idea_summary DROP COLUMN opinions');
    }
    return this.connection;
  }
  private has(table: string, column: string): boolean {
    const columns = this.connection.prepare(`PRAGMA table_info(${table})`).all();
    return columns.some(({ name }) => name === column);
  }
}

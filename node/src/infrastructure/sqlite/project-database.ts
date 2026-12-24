import type { DatabaseSync } from 'node:sqlite';
import { SqliteDatabase } from './sqlite-database.js';

export const PROJECT_TABLES = `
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
    reason TEXT,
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
    head TEXT,
    unfixed TEXT,
    wanted TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS build_step (
    id INTEGER PRIMARY KEY,
    build_id INTEGER NOT NULL REFERENCES build (id),
    created_at REAL NOT NULL,
    kind TEXT NOT NULL,
    text TEXT NOT NULL,
    detail TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS agent_choice (
    id INTEGER PRIMARY KEY,
    created_at REAL NOT NULL,
    author TEXT NOT NULL,
    agent TEXT NOT NULL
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

/** 셀 행동을 꼭 정하게 하기 전에 확정했거나 확정을 받던 PRD예요. 사람들이 이미 본 것이라 다시 정하게 하지 않아요. */
const CONFIRMED_WITHOUT_EVENTS = `
  UPDATE prd SET body = json_set(body, '$.uncounted', '셀 행동을 꼭 정하기 전에 확정을 올렸어요.')
    WHERE json_array_length(body, '$.events') = 0 AND json_extract(body, '$.uncounted') IS NULL
      AND id IN (SELECT prd_id FROM task WHERE kind = 'prd' AND state IN ('waiting', 'approved'));
`;

/** 표를 만든 뒤에 더한 칸이에요. 앞서 만든 파일에는 없어서 열 때 더해요. */
const ADDED = [
  ['task', 'ask', 'TEXT'],
  ['task', 'reason', 'TEXT'],
  ['idea', 'place', 'TEXT'],
  ['build', 'held', 'TEXT'],
  ['build', 'merged_at', 'REAL'],
  ['build', 'base', 'TEXT'],
  ['build', 'head', 'TEXT'],
  ['build', 'unfixed', 'TEXT'],
  ['build', 'wanted', 'TEXT'],
  ['idea_opinion', 'dropped', 'INTEGER NOT NULL DEFAULT 0'],
  ['feature_request', 'direct', 'INTEGER NOT NULL DEFAULT 0'],
  ['feature_request', 'author', "TEXT NOT NULL DEFAULT 'owner'"],
  ['feature_request', 'participants', `TEXT NOT NULL DEFAULT '["owner"]'`],
  ['feature_request', 'place', 'TEXT'],
  ['chat_message', 'name', 'TEXT'],
  ['chat_session', 'agent', "TEXT NOT NULL DEFAULT 'claude'"],
  ['chat_message', 'member', 'TEXT'],
] as const;

/** 프로젝트 하나의 일을 두는 파일이에요. */
export class ProjectDatabase extends SqliteDatabase {
  protected prepare(connection: DatabaseSync): void {
    connection.exec(PROJECT_TABLES + INDEXES + CONFIRMED_WITHOUT_EVENTS);
    const has = (table: string, column: string): boolean =>
      connection
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .some(({ name }) => name === column);
    for (const [table, column, type] of ADDED) {
      if (!has(table, column)) connection.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
    // 정리가 의견을 읽던 때의 칸이에요. 비워 둘 수 없는 칸이라 남겨 두면 새 정리를 적지 못해요.
    if (has('idea_summary', 'opinions')) connection.exec('ALTER TABLE idea_summary DROP COLUMN opinions');
  }
}

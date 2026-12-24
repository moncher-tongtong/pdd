import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue, SQLOutputValue, StatementSync } from 'node:sqlite';
import { Subject } from 'rxjs';

/** 적는 말에서 바뀌는 표의 이름을 읽어요. */
const WRITES = /^\s*(?:INSERT(?: OR \w+)? INTO|UPDATE|DELETE FROM)\s+(\w+)/;

/** 저장소들이 함께 쓰는 파일이에요. */
export abstract class SqliteDatabase {
  /** 적을 때마다 그 표의 이름을 알려요. */
  readonly writes = new Subject<string>();

  private readonly connection: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();
  private isClosed = false;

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

  /**
   * 하나라도 실패하면 모두 없던 일로 해요.
   *
   * 처음부터 적을 자리를 잡아요. 읽은 뒤에 잡으면 그사이 다른 프로세스가 적었을 때 기다리지 않고 바로 실패해요.
   */
  atomically<Result>(work: () => Result): Result {
    const connection = this.opened();
    if (connection.isTransaction) return work();
    return transacted(connection, work);
  }

  /** 닫는 사이에 끝나지 않은 일이 있어도 파일을 다시 열지 않아요. */
  close(): void {
    this.isClosed = true;
    this.statements.clear();
    if (this.connection.isOpen) this.connection.close();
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
    if (this.isClosed) throw new Error(`닫은 데이터베이스예요: ${this.path}`);
    if (!this.connection.isOpen) {
      mkdirSync(dirname(this.path), { recursive: true });
      this.connection.open();
      // 나눈 이야기와 비밀번호의 해시가 있어서 이 컴퓨터의 다른 사용자는 읽지 못하게 해요.
      if (this.path !== ':memory:') chmodSync(this.path, 0o600);
      transacted(this.connection, () => this.prepare(this.connection));
      // 서버가 적는 동안에도 `pdd invite` 같은 명령이 읽고, 답을 쓰는 동안 잇달아 적어도 기다리지 않아요.
      this.connection.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    }
    return this.connection;
  }

  /** 표를 만들고, 앞서 만든 파일이면 지금의 모양으로 고쳐요. */
  protected abstract prepare(connection: DatabaseSync): void;
}

function transacted<Result>(connection: DatabaseSync, work: () => Result): Result {
  connection.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    connection.exec('COMMIT');
    return result;
  } catch (error) {
    connection.exec('ROLLBACK');
    throw error;
  }
}

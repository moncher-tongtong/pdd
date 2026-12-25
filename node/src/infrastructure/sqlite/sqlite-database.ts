import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue, SQLOutputValue, StatementSync } from 'node:sqlite';

/** 저장소들이 함께 쓰는 파일이에요. */
export abstract class SqliteDatabase {
  private readonly connection: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();
  private isClosed = false;

  constructor(private readonly path: string) {
    this.connection = new DatabaseSync(path, { open: false, timeout: 5000 });
  }

  run(sql: string, ...values: SQLInputValue[]): void {
    this.statement(sql).run(...values);
  }

  all(sql: string, ...values: SQLInputValue[]): Record<string, SQLOutputValue>[] {
    return this.statement(sql).all(...values);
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

  private statement(sql: string): StatementSync {
    const connection = this.opened();
    const kept = this.statements.get(sql) ?? connection.prepare(sql);
    this.statements.set(sql, kept);
    return kept;
  }

  /** 파일이 깨진 프로젝트도 띄워서 보관할 수 있게 처음 쓸 때 열어요. */
  private opened(): DatabaseSync {
    if (this.isClosed) throw new Error(`닫은 데이터베이스예요: ${this.path}`);
    if (!this.connection.isOpen) {
      mkdirSync(dirname(this.path), { recursive: true });
      this.connection.open();
      try {
        // 나눈 이야기와 로그인한 곳이 있어서 이 컴퓨터의 다른 사용자는 읽지 못하게 해요.
        if (this.path !== ':memory:') chmodSync(this.path, 0o600);
        this.prepare(this.connection);
        // 답을 쓰는 동안 잇달아 적어도 기다리지 않아요.
        this.connection.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
      } catch (error) {
        // 열어 두면 다음에 부를 때 표를 맞추지 않은 채로 써요.
        this.connection.close();
        throw error;
      }
    }
    return this.connection;
  }

  /** 처음 열 때 표를 지금의 모양으로 맞춰요. */
  protected abstract prepare(connection: DatabaseSync): void;
}

/** 이 파일에 아직 하지 않은 것을 차례로 하고, 몇 번째까지 했는지를 파일의 `user_version`에 적어요. */
export function migrate(connection: DatabaseSync, migrations: readonly string[]): void {
  const { user_version: done } = connection.prepare('PRAGMA user_version').get() as { user_version: number };
  if (done > migrations.length)
    throw new Error(
      `더 새로운 버전의 서버가 만든 파일이라 열지 않아요. 그 버전의 서버를 실행해 주세요: ${connection.location()}`,
    );
  if (!done && connection.prepare('SELECT 1 FROM sqlite_schema').get())
    throw new Error(
      `버전을 적지 않던 서버가 만든 파일이라 열지 않아요. 개발용 서버면 .build/dev를 지우고 다시 실행해 주세요: ${connection.location()}`,
    );
  for (let version = done; version < migrations.length; version++)
    transacted(connection, () => {
      connection.exec(migrations[version]);
      connection.exec(`PRAGMA user_version = ${version + 1}`);
    });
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

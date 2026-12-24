import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS = join(import.meta.dirname, '..', '..', 'migrations');

/** 여러 번 쓰는 일을 한 번에 해요. 하다가 던지면 쓴 것을 모두 되돌려요. */
export function transaction<Result>(database: DatabaseSync, work: () => Result): Result {
  database.exec('BEGIN');
  try {
    const result = work();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

/** 아직 돌리지 않은 `migrations`의 파일을 이름 순서대로 한 번씩 돌려요. */
export function openDatabase(path: string): DatabaseSync {
  // 테이블을 새로 만들어 옮기는 migration이 딸린 행까지 지우지 않게, 외래 키는 모두 돌린 뒤에 켜요.
  const database = new DatabaseSync(path, { enableForeignKeyConstraints: false });
  database.exec('CREATE TABLE IF NOT EXISTS migration (name TEXT PRIMARY KEY) STRICT');
  const done = new Set(
    database
      .prepare('SELECT name FROM migration')
      .all()
      .map(({ name }) => name),
  );
  for (const name of readdirSync(MIGRATIONS).toSorted()) {
    if (done.has(name)) continue;
    transaction(database, () => {
      database.exec(readFileSync(join(MIGRATIONS, name), 'utf8'));
      const [broken] = database.prepare('PRAGMA foreign_key_check').all();
      if (broken)
        throw new Error(`${name}: ${String(broken['table'])}에 없는 행을 가리키는 행이 생겨요.`);
      database.prepare('INSERT INTO migration (name) VALUES (?)').run(name);
    });
  }
  database.exec('PRAGMA foreign_keys = ON');
  return database;
}

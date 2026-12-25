import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as rest } from 'node:timers/promises';
import { DatabaseError, Pool } from 'pg';
import type { PoolClient } from 'pg';

const MIGRATIONS = join(import.meta.dirname, '..', '..', 'migrations');

/** 가장 작은 Postgres는 연결을 20개까지 받아요. 배포하느라 앞뒤 서버가 함께 떠도 넘지 않는 수예요. */
const CONNECTIONS = 8;

/** 아무도 쓰지 않아 잠든 Postgres는 깨어나는 데 25초까지 걸려요. */
const WAKE_MS = 40_000;

/** 동시에 온 요청과 부딪힌 일을 다시 해 보는 횟수예요. 부딪힐수록 더 오래 쉬어요. */
const RETRIES = 10;
const RETRY_MS = 50;

/** 처음 쓸 때 이어지고, 이은 연결은 Postgres가 잠들지 않게 계속 쥐고 있어요. */
export function connect(url: string): Pool {
  const database = new Pool({
    connectionString: url,
    max: CONNECTIONS,
    connectionTimeoutMillis: WAKE_MS,
    idleTimeoutMillis: 0,
    keepAlive: true,
  });
  // 듣는 곳이 없으면 쉬던 연결 하나가 끊길 때 서버가 꺼져요.
  database.on('error', ({ message }) => console.error(message));
  return database;
}

/**
 * 읽고 판단해서 쓰는 일을 혼자 하는 것처럼 한 번에 해요. 하다가 던지면 쓴 것을 모두 되돌려요.
 * 동시에 온 요청과 부딪히면 `work`를 처음부터 다시 돌려요.
 */
export async function transaction<Result>(
  database: Pool,
  work: (client: PoolClient) => Promise<Result>,
): Promise<Result> {
  for (let tried = 1; ; tried += 1) {
    try {
      return await attempt(database, 'BEGIN ISOLATION LEVEL SERIALIZABLE', work);
    } catch (error) {
      if (tried > RETRIES || !isCollision(error)) throw error;
      await rest(Math.random() * RETRY_MS * tried);
    }
  }
}

/** 아직 돌리지 않은 `migrations`의 파일을 이름 순서대로 한 번씩 돌려요. 하나라도 실패하면 모두 되돌려요. */
export async function migrate(database: Pool): Promise<void> {
  await attempt(database, 'BEGIN', async (client) => {
    // 함께 뜬 다른 서버가 끝낼 때까지 기다려요.
    await client.query('SELECT pg_advisory_xact_lock(1)');
    await client.query('CREATE TABLE IF NOT EXISTS migration (name text PRIMARY KEY)');
    const { rows } = await client.query<{ name: string }>('SELECT name FROM migration');
    const done = new Set(rows.map(({ name }) => name));
    for (const name of readdirSync(MIGRATIONS).toSorted()) {
      if (done.has(name)) continue;
      await client.query(readFileSync(join(MIGRATIONS, name), 'utf8'));
      await client.query('INSERT INTO migration (name) VALUES ($1)', [name]);
    }
  });
}

async function attempt<Result>(
  database: Pool,
  begin: string,
  work: (client: PoolClient) => Promise<Result>,
): Promise<Result> {
  const client = await database.connect();
  let broken: Error | undefined;
  try {
    await client.query(begin);
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch((cause: unknown) => {
      broken = new Error('되돌리지 못한 연결은 버려요.', { cause });
    });
    throw error;
  } finally {
    client.release(broken);
  }
}

const isCollision = (error: unknown): boolean =>
  error instanceof DatabaseError && (error.code === '40001' || error.code === '40P01');

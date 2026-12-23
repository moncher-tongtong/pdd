import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { RequestPrdRepository } from '../../features/request-prd/interfaces/request-prd-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteRequestPrdRepository extends RequestPrdRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  add(requestId: string, prd: Prd): void {
    this.database.run(
      'INSERT INTO prd (request_id, created_at, body) VALUES (?, ?, ?)',
      requestId,
      Date.now() / 1000,
      JSON.stringify(prd),
    );
  }

  latest(requestId: string): { version: number; prd: Prd } | undefined {
    const [row] = this.database.all(
      'SELECT id, body FROM prd WHERE request_id = ? ORDER BY id DESC LIMIT 1',
      requestId,
    );
    // 물음을 역할에게 넘기기 전에 적은 PRD에는 asks가 없어요.
    return row && { version: row.id as number, prd: { asks: [], ...JSON.parse(row.body as string) } as Prd };
  }
}

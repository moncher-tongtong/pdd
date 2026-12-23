import type { Build } from '../../features/request-build/entities/request-build.entity.js';
import { RequestBuildRepository } from '../../features/request-build/interfaces/request-build-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteRequestBuildRepository extends RequestBuildRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  start(requestId: string, prdVersion: number): number {
    const [row] = this.database.all(
      'INSERT INTO build (request_id, prd_id, created_at) VALUES (?, ?, ?) RETURNING id',
      requestId,
      prdVersion,
      Date.now() / 1000,
    );
    return row.id as number;
  }

  finish(id: number, problem?: string): void {
    this.database.run(
      'UPDATE build SET finished_at = ?, problem = ? WHERE id = ?',
      Date.now() / 1000,
      problem ?? null,
      id,
    );
  }

  latest(requestId: string): Build | undefined {
    const [row] = this.database.all(
      'SELECT * FROM build WHERE request_id = ? ORDER BY id DESC LIMIT 1',
      requestId,
    );
    return (
      row && {
        id: row.id as number,
        prdVersion: row.prd_id as number,
        finishedAt: (row.finished_at as number | null) ?? undefined,
        problem: (row.problem as string | null) ?? undefined,
      }
    );
  }
}

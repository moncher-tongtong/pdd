import type { Build, BuildStep } from '../../features/request-build/entities/request-build.entity.js';
import { RequestBuildRepository } from '../../features/request-build/interfaces/request-build-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteRequestBuildRepository extends RequestBuildRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  start(
    requestId: string,
    prdVersion: number,
    { range, unfixed, wanted }: Pick<Build, 'range' | 'unfixed' | 'wanted'>,
  ): number {
    const [row] = this.database.all(
      `INSERT INTO build (request_id, prd_id, created_at, base, head, unfixed, wanted)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       RETURNING id`,
      requestId,
      prdVersion,
      Date.now() / 1000,
      range?.base ?? null,
      range?.head ?? null,
      unfixed ?? null,
      wanted ?? null,
    );
    return row.id as number;
  }

  leave(id: number, unfixed: string): void {
    this.database.run('UPDATE build SET unfixed = ? WHERE id = ?', unfixed, id);
  }

  finish(
    id: number,
    { problem, held, merged, range }: Pick<Build, 'problem' | 'held' | 'merged' | 'range'>,
  ): void {
    const now = Date.now() / 1000;
    this.database.run(
      'UPDATE build SET finished_at = ?, problem = ?, held = ?, merged_at = ?, base = ?, head = ? WHERE id = ?',
      now,
      problem ?? null,
      held ?? null,
      merged ? now : null,
      range?.base ?? null,
      range?.head ?? null,
      id,
    );
  }

  addStep(id: number, { kind, text, detail }: Omit<BuildStep, 'at'>): void {
    this.database.run(
      'INSERT INTO build_step (build_id, created_at, kind, text, detail) VALUES (?, ?, ?, ?, ?)',
      id,
      Date.now() / 1000,
      kind,
      text,
      detail ?? null,
    );
  }

  steps(requestId: string): BuildStep[] {
    return this.database
      .all(
        `SELECT build_step.* FROM build_step JOIN build ON build.id = build_id
         WHERE request_id = ? ORDER BY build_step.id`,
        requestId,
      )
      .map((row) => ({
        at: row.created_at as number,
        kind: row.kind as BuildStep['kind'],
        text: row.text as string,
        detail: (row.detail as string | null) ?? undefined,
      }));
  }

  merged(requestId: string): boolean {
    const merges = 'SELECT 1 FROM build WHERE request_id = ? AND merged_at IS NOT NULL LIMIT 1';
    return this.database.all(merges, requestId).length > 0;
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
        held: (row.held as string | null) ?? undefined,
        merged: row.merged_at !== null,
        unfixed: (row.unfixed as string | null) ?? undefined,
        wanted: (row.wanted as string | null) ?? undefined,
        range: row.base === null ? undefined : { base: row.base as string, head: row.head as string },
      }
    );
  }
}

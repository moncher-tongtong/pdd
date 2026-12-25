import type { Assignment } from '../../features/agent/interfaces/agents.interface.js';
import type {
  Build,
  BuildStep,
  FileChange,
  Landed,
  Made,
} from '../../features/request-build/entities/request-build.entity.js';
import { RequestBuildRepository } from '../../features/request-build/interfaces/request-build-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteRequestBuildRepository extends RequestBuildRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  wait({ requestId, prdVersion, merges, person }: Parameters<RequestBuildRepository['wait']>[0]): void {
    this.database.run(
      `INSERT INTO build (request_id, prd_id, created_at, merges, person) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (request_id) WHERE started_at IS NULL
       DO UPDATE SET prd_id = excluded.prd_id, merges = excluded.merges, person = excluded.person`,
      requestId,
      prdVersion,
      Date.now() / 1000,
      Number(merges),
      person ?? null,
    );
  }

  waiting(): Pick<Build, 'id' | 'requestId' | 'merges' | 'person'>[] {
    return this.database
      .all('SELECT id, request_id, merges, person FROM build WHERE started_at IS NULL ORDER BY id')
      .map((row) => ({
        id: row.id as number,
        requestId: row.request_id as string,
        merges: row.merges === 1,
        person: (row.person as string | null) ?? undefined,
      }));
  }

  drop(id: number): void {
    this.database.run('DELETE FROM build WHERE id = ?', id);
  }

  start(
    id: number,
    prdVersion: number,
    { range, unfixed, wanted, pull, seat }: Parameters<RequestBuildRepository['start']>[2],
  ): void {
    this.database.run(
      `UPDATE build SET started_at = ?, prd_id = ?, base = ?, head = ?, unfixed = ?, wanted = ?, pull = ?, seat = ?,
         assigned = NULL WHERE id = ?`,
      Date.now() / 1000,
      prdVersion,
      range?.base ?? null,
      range?.head ?? null,
      unfixed ?? null,
      wanted ?? null,
      pull ?? null,
      seat ?? null,
      id,
    );
  }

  unfinished(): Build[] {
    return this.database
      .all('SELECT * FROM build WHERE started_at IS NOT NULL AND finished_at IS NULL ORDER BY id')
      .map(buildIn);
  }

  sit(id: number, seat: string): void {
    this.database.run('UPDATE build SET seat = ? WHERE id = ?', seat, id);
  }

  assign(id: number, { agent, options }: Assignment): void {
    const assigned = JSON.stringify({ agent, options });
    this.database.run('UPDATE build SET assigned = ? WHERE id = ?', assigned, id);
  }

  sendBack(
    requestId: string,
    prdVersion: number,
    { problem, unfixed, wanted, person, seat }: Parameters<RequestBuildRepository['sendBack']>[2],
  ): void {
    const now = Date.now() / 1000;
    this.database.run(
      `INSERT INTO build (request_id, prd_id, created_at, started_at, finished_at, problem, unfixed, wanted,
         person, seat)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      requestId,
      prdVersion,
      now,
      now,
      now,
      problem ?? null,
      unfixed ?? null,
      wanted ?? null,
      person ?? null,
      seat ?? null,
    );
  }

  leave(id: number, unfixed: string): void {
    this.database.run('UPDATE build SET unfixed = ? WHERE id = ?', unfixed, id);
  }

  pass({ id, requestId }: Pick<Build, 'id' | 'requestId'>, { range, files, shots }: Made): void {
    this.database.atomically(() => {
      this.database.run('UPDATE build SET base = ?, head = ? WHERE id = ?', range.base, range.head, id);
      this.database.run(
        'INSERT OR REPLACE INTO build_change (request_id, body) VALUES (?, ?)',
        requestId,
        JSON.stringify(files),
      );
      this.database.run('DELETE FROM build_shot WHERE request_id = ?', requestId);
      for (const [rule, image] of Object.entries(shots))
        this.database.run(
          'INSERT INTO build_shot (request_id, rule, image) VALUES (?, ?, ?)',
          requestId,
          rule,
          image,
        );
    });
  }

  propose(id: number, pull: string): void {
    this.database.run('UPDATE build SET pull = ? WHERE id = ?', pull, id);
  }

  finish(
    id: number,
    {
      problem,
      held,
      merged,
      head,
      hosting,
      serverOnly = false,
    }: Pick<Build, 'problem' | 'held' | 'merged' | 'hosting'> & Partial<Pick<Landed, 'head' | 'serverOnly'>>,
  ): void {
    const now = Date.now() / 1000;
    this.database.run(
      `UPDATE build SET finished_at = ?, problem = ?, held = ?, merged_at = ?, head = coalesce(?, head),
         hosting = ?, server_only = ? WHERE id = ?`,
      now,
      problem ?? null,
      held ?? null,
      merged ? now : null,
      head ?? null,
      hosting ? JSON.stringify(hosting) : null,
      Number(serverOnly),
      id,
    );
  }

  remake(requestId: string, problem: string): void {
    this.database.run(
      `UPDATE build SET problem = iif(finished_at IS NULL, NULL, ?), held = NULL, base = NULL, head = NULL,
         unfixed = NULL, pull = NULL, seat = NULL, assigned = NULL, merges = 0, wanted = iif(merges, (
           SELECT wanted FROM build AS seen WHERE seen.request_id = build.request_id AND seen.id < build.id
             ORDER BY seen.id DESC LIMIT 1
         ), wanted)
         WHERE merged_at IS NULL AND request_id = ?`,
      problem,
      requestId,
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

  landed(): Landed[] {
    return this.database
      .all(
        'SELECT id, request_id, head, server_only FROM build WHERE merged_at IS NOT NULL ORDER BY merged_at, id',
      )
      .map((row) => ({
        build: row.id as number,
        requestId: row.request_id as string,
        head: row.head as string,
        serverOnly: row.server_only === 1,
      }));
  }

  lander(): string | undefined {
    const [row] = this.database.all(
      'SELECT person FROM build WHERE merged_at IS NOT NULL ORDER BY merged_at DESC, id DESC LIMIT 1',
    );
    return (row?.person as string | null | undefined) ?? undefined;
  }

  hosting(): Build['hosting'] {
    const [row] = this.database.all(
      `SELECT hosting FROM build WHERE merged_at IS NOT NULL AND hosting IS NOT NULL
       ORDER BY merged_at DESC, id DESC LIMIT 1`,
    );
    return row && (JSON.parse(row.hosting as string) as Build['hosting']);
  }

  latest(requestId: string): Build | undefined {
    const [row] = this.database.all(
      'SELECT * FROM build WHERE request_id = ? AND started_at IS NOT NULL ORDER BY id DESC LIMIT 1',
      requestId,
    );
    return row && buildIn(row);
  }

  changes(requestId: string): FileChange[] {
    const [row] = this.database.all('SELECT body FROM build_change WHERE request_id = ?', requestId);
    return row ? (JSON.parse(row.body as string) as FileChange[]) : [];
  }

  shot(requestId: string, rule: string): Uint8Array | undefined {
    const [row] = this.database.all(
      'SELECT image FROM build_shot WHERE request_id = ? AND rule = ?',
      requestId,
      rule,
    );
    return row?.image as Uint8Array | undefined;
  }
}

const buildIn = (row: ReturnType<ProjectDatabase['all']>[number]): Build => ({
  id: row.id as number,
  requestId: row.request_id as string,
  prdVersion: row.prd_id as number,
  person: (row.person as string | null) ?? undefined,
  seat: (row.seat as string | null) ?? undefined,
  assigned: row.assigned ? (JSON.parse(row.assigned as string) as Assignment) : undefined,
  merges: row.merges === 1,
  startedAt: row.started_at as number,
  problem: (row.problem as string | null) ?? undefined,
  held: (row.held as string | null) ?? undefined,
  merged: row.merged_at !== null,
  hosting: row.hosting ? (JSON.parse(row.hosting as string) as Build['hosting']) : undefined,
  unfixed: (row.unfixed as string | null) ?? undefined,
  wanted: (row.wanted as string | null) ?? undefined,
  range: row.base === null ? undefined : { base: row.base as string, head: row.head as string },
  pull: (row.pull as string | null) ?? undefined,
});

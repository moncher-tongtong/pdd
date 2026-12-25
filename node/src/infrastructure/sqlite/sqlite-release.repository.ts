import type {
  AppServer,
  Press,
  Release,
  ReleaseItem,
  ReleaseLane,
  ReleaseSetting,
  ReleaseStage,
  StoreLook,
} from '../../features/release/entities/release.entity.js';
import { ReleaseRepository } from '../../features/release/interfaces/release-repository.interface.js';
import type { NewBuild } from '../../features/release/interfaces/release-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

type Item = Pick<ReleaseItem, 'build' | 'requestId'>;

export class SqliteReleaseRepository extends ReleaseRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  addSetting(setting: ReleaseSetting, author: string): void {
    this.database.run(
      'INSERT INTO release_setting (created_at, author, body) VALUES (?, ?, ?)',
      Date.now() / 1000,
      author,
      JSON.stringify(setting),
    );
  }

  setting(): ReleaseSetting | undefined {
    const [row] = this.database.all('SELECT body FROM release_setting ORDER BY id DESC LIMIT 1');
    return row && (JSON.parse(row.body as string) as ReleaseSetting);
  }

  keepLook(look: StoreLook): void {
    this.database.run('INSERT OR REPLACE INTO release_look (id, body) VALUES (1, ?)', JSON.stringify(look));
  }

  look(): StoreLook | undefined {
    const [row] = this.database.all('SELECT body FROM release_look');
    return row && (JSON.parse(row.body as string) as StoreLook);
  }

  enqueue({ build, requestId }: Item, press?: Pick<Press, 'member' | 'roles'>): void {
    this.database.run(
      'INSERT INTO release_item (build_id, request_id, created_at, author, roles) VALUES (?, ?, ?, ?, ?)',
      build,
      requestId,
      Date.now() / 1000,
      press?.member ?? null,
      JSON.stringify(press?.roles ?? []),
    );
  }

  presses(requestId: string): Press[] {
    return this.database
      .all('SELECT * FROM release_item WHERE request_id = ? AND author IS NOT NULL', requestId)
      .map((row) => ({
        member: row.author as string,
        roles: JSON.parse(row.roles as string) as string[],
        createdAt: row.created_at as number,
      }));
  }

  dequeue(build: number): void {
    this.database.run('DELETE FROM release_item WHERE build_id = ? AND release_id IS NULL', build);
  }

  queue(): ReleaseItem[] {
    return this.database
      .all('SELECT * FROM release_item WHERE release_id IS NULL ORDER BY created_at, build_id')
      .map(itemIn);
  }

  current(lane: ReleaseLane): Release | undefined {
    const [row] = this.database.all('SELECT * FROM release WHERE released_at IS NULL AND lane = ?', lane);
    return row && releaseIn(row);
  }

  list(): Release[] {
    return this.database.all('SELECT * FROM release ORDER BY id').map(releaseIn);
  }

  items(release: number): ReleaseItem[] {
    return this.database
      .all('SELECT * FROM release_item WHERE release_id = ? ORDER BY build_id', release)
      .map(itemIn);
  }

  start({ lane, version, build, commit }: NewBuild, items: Item[]): void {
    this.database.atomically(() => {
      this.database.run(
        'INSERT INTO release (lane, version, build, head, stage, staged_at) VALUES (?, ?, ?, ?, ?, ?)',
        lane,
        version,
        build,
        commit,
        'serving',
        Date.now() / 1000,
      );
      this.take(this.current(lane)!.id, items);
    });
  }

  restart(id: number, { version, build, commit }: Omit<NewBuild, 'lane'>, items: Item[]): void {
    this.database.atomically(() => {
      this.database.run(
        'UPDATE release SET version = ?, build = ?, head = ? WHERE id = ?',
        version,
        build,
        commit,
        id,
      );
      this.stage(id, 'serving');
      this.take(id, items);
    });
  }

  stage(id: number, stage: ReleaseStage, problem?: string): void {
    this.database.run(
      'UPDATE release SET stage = ?, staged_at = ?, problem = ? WHERE id = ?',
      stage,
      Date.now() / 1000,
      problem ?? null,
      id,
    );
  }

  release(id: number): void {
    this.database.run(
      'UPDATE release SET released_at = ?, problem = NULL WHERE id = ?',
      Date.now() / 1000,
      id,
    );
  }

  addServer({ commit, url, api }: AppServer): void {
    this.database.run(
      'INSERT INTO release_server (created_at, head, url, api) VALUES (?, ?, ?, ?)',
      Date.now() / 1000,
      commit,
      url,
      JSON.stringify(api),
    );
  }

  server(): AppServer | undefined {
    const [row] = this.database.all('SELECT * FROM release_server ORDER BY id DESC LIMIT 1');
    return (
      row && {
        commit: row.head as string,
        url: row.url as string,
        api: JSON.parse(row.api as string) as AppServer['api'],
      }
    );
  }

  private take(release: number, items: Item[]): void {
    for (const { build, requestId } of items)
      this.database.run(
        `INSERT INTO release_item (build_id, request_id, created_at, release_id, carried) VALUES (?, ?, ?, ?, 1)
         ON CONFLICT (build_id) DO UPDATE SET release_id = excluded.release_id`,
        build,
        requestId,
        Date.now() / 1000,
        release,
      );
  }
}

type Row = ReturnType<ProjectDatabase['all']>[number];

const itemIn = (row: Row): ReleaseItem => ({
  build: row.build_id as number,
  requestId: row.request_id as string,
  carried: row.carried === 1,
  at: row.created_at as number,
});

const releaseIn = (row: Row): Release => ({
  id: row.id as number,
  lane: row.lane as ReleaseLane,
  version: row.version as string,
  build: row.build as string,
  commit: row.head as string,
  stage: row.stage as ReleaseStage,
  stagedAt: row.staged_at as number,
  problem: (row.problem as string | null) ?? undefined,
  releasedAt: (row.released_at as number | null) ?? undefined,
});

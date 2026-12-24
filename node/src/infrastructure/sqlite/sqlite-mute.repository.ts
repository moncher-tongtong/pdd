import type { Observable } from 'rxjs';
import { MuteRepository } from '../../features/notice/interfaces/mute-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

export class SqliteMuteRepository extends MuteRepository {
  readonly changes: Observable<string>;

  constructor(private readonly database: SharedDatabase) {
    super();
    this.changes = database.mutes;
  }

  has(project: string, person: string): boolean {
    const sql = 'SELECT 1 FROM mute WHERE project_id = ? AND person = ? AND removed_at IS NULL';
    return this.database.all(sql, project, person).length > 0;
  }

  removedAt(project: string, person: string): number | undefined {
    const sql = 'SELECT removed_at FROM mute WHERE project_id = ? AND person = ? AND removed_at IS NOT NULL';
    const [row] = this.database.all(sql, project, person);
    return row?.removed_at as number | undefined;
  }

  add(project: string, person: string): void {
    this.database.run('INSERT OR REPLACE INTO mute (project_id, person) VALUES (?, ?)', project, person);
    this.database.mutes.next(person);
  }

  remove(project: string, person: string): void {
    const sql = 'UPDATE mute SET removed_at = ? WHERE project_id = ? AND person = ? AND removed_at IS NULL';
    this.database.run(sql, Date.now() / 1000, project, person);
    this.database.mutes.next(person);
  }
}

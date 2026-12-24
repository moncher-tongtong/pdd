import { MuteRepository } from '../../features/notice/interfaces/mute-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteMuteRepository extends MuteRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  has(member: string): boolean {
    const sql = 'SELECT 1 FROM mute WHERE member = ? AND removed_at IS NULL';
    return this.database.all(sql, member).length > 0;
  }

  removedAt(member: string): number | undefined {
    const sql = 'SELECT removed_at FROM mute WHERE member = ? AND removed_at IS NOT NULL';
    const [row] = this.database.all(sql, member);
    return row?.removed_at as number | undefined;
  }

  add(member: string): void {
    this.database.run('INSERT OR REPLACE INTO mute (member) VALUES (?)', member);
  }

  remove(member: string): void {
    const sql = 'UPDATE mute SET removed_at = ? WHERE member = ? AND removed_at IS NULL';
    this.database.run(sql, Date.now() / 1000, member);
  }
}

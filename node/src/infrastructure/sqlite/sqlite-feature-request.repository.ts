import type { FeatureRequest } from '../../features/feature-request/entities/feature-request.entity.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteFeatureRequestRepository extends FeatureRequestRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  save(request: FeatureRequest): void {
    const { id, createdAt, label, idea, figma, deployNow, direct, author, participants, place } = request;
    this.database.run(
      `INSERT INTO feature_request
        (id, created_at, label, idea, figma, deploy_now, direct, author, participants, place)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      createdAt,
      label,
      idea,
      figma ?? null,
      Number(deployNow),
      Number(direct),
      author,
      JSON.stringify(participants),
      place ? JSON.stringify(place) : null,
    );
  }

  chooseDeploy(id: string, deployNow: boolean): void {
    this.database.run('UPDATE feature_request SET deploy_now = ? WHERE id = ?', Number(deployNow), id);
  }

  changeParticipants(id: string, participants: string[]): void {
    this.database.run(
      'UPDATE feature_request SET participants = ? WHERE id = ?',
      JSON.stringify(participants),
      id,
    );
  }

  remove(id: string): void {
    this.database.atomically(() => {
      this.database.run(
        'DELETE FROM build_step WHERE build_id IN (SELECT id FROM build WHERE request_id = ?)',
        id,
      );
      for (const table of [
        'build',
        'build_change',
        'build_shot',
        'task',
        'prd',
        'prd_writing',
        'chat_message',
        'chat_session',
      ])
        this.database.run(`DELETE FROM ${table} WHERE request_id = ?`, id);
      this.database.run('DELETE FROM feature_request WHERE id = ?', id);
      this.database.run(
        'INSERT OR REPLACE INTO removed_request (id, removed_at) VALUES (?, ?)',
        id,
        Date.now() / 1000,
      );
    });
  }

  removedAt(id: string): number | undefined {
    // 요청을 지운 아이디어를 다시 확정하면 같은 id로 돌아와요.
    if (this.find(id)) return undefined;
    const [row] = this.database.all('SELECT removed_at FROM removed_request WHERE id = ?', id);
    return row?.removed_at as number | undefined;
  }

  findAll(): FeatureRequest[] {
    return this.database.all('SELECT * FROM feature_request ORDER BY created_at').map(requestIn);
  }

  find(id: string): FeatureRequest | undefined {
    const [row] = this.database.all('SELECT * FROM feature_request WHERE id = ?', id);
    return row && requestIn(row);
  }
}

const requestIn = (row: ReturnType<ProjectDatabase['all']>[number]): FeatureRequest => ({
  id: row.id as string,
  createdAt: row.created_at as number,
  label: row.label as string,
  idea: row.idea as string,
  ...(row.figma !== null && { figma: row.figma as string }),
  ...(row.place !== null && { place: JSON.parse(row.place as string) as FeatureRequest['place'] }),
  deployNow: row.deploy_now === 1,
  direct: row.direct === 1,
  author: row.author as string,
  participants: JSON.parse(row.participants as string) as string[],
});

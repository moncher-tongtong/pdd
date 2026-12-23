import type { FeatureRequest } from '../../features/feature-request/entities/feature-request.entity.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteFeatureRequestRepository extends FeatureRequestRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  save({ id, createdAt, label, idea, figma, deployNow }: FeatureRequest): void {
    this.database.run(
      'INSERT INTO feature_request (id, created_at, label, idea, figma, deploy_now) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      createdAt,
      label,
      idea,
      figma ?? null,
      Number(deployNow),
    );
  }

  chooseDeploy(id: string, deployNow: boolean): void {
    this.database.run('UPDATE feature_request SET deploy_now = ? WHERE id = ?', Number(deployNow), id);
  }

  remove(id: string): void {
    this.database.atomically(() => {
      this.database.run(
        'DELETE FROM build_step WHERE build_id IN (SELECT id FROM build WHERE request_id = ?)',
        id,
      );
      for (const table of ['build', 'task', 'prd', 'chat_message', 'chat_session'])
        this.database.run(`DELETE FROM ${table} WHERE request_id = ?`, id);
      this.database.run('DELETE FROM feature_request WHERE id = ?', id);
    });
  }

  findAll(): FeatureRequest[] {
    return this.database.all('SELECT * FROM feature_request ORDER BY created_at').map((row) => ({
      id: row.id as string,
      createdAt: row.created_at as number,
      label: row.label as string,
      idea: row.idea as string,
      ...(row.figma !== null && { figma: row.figma as string }),
      deployNow: row.deploy_now === 1,
    }));
  }
}

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FeatureRequest } from '../../features/feature-request/entities/feature-request.entity.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';

const TABLE = `
  CREATE TABLE IF NOT EXISTS feature_request (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    label TEXT NOT NULL,
    idea TEXT NOT NULL,
    figma TEXT,
    deploy_now INTEGER NOT NULL
  ) STRICT
`;

export class SqliteFeatureRequestRepository extends FeatureRequestRepository {
  private readonly connection: DatabaseSync;

  constructor(private readonly path: string) {
    super();
    this.connection = new DatabaseSync(path, { open: false });
  }

  save({ id, createdAt, label, idea, figma, deployNow }: FeatureRequest): void {
    this.opened()
      .prepare(
        'INSERT INTO feature_request (id, created_at, label, idea, figma, deploy_now) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(id, createdAt, label, idea, figma ?? null, Number(deployNow));
  }

  findAll(): FeatureRequest[] {
    return this.opened()
      .prepare('SELECT * FROM feature_request ORDER BY created_at')
      .all()
      .map((row) => ({
        id: row.id as string,
        createdAt: row.created_at as number,
        label: row.label as string,
        idea: row.idea as string,
        ...(row.figma !== null && { figma: row.figma as string }),
        deployNow: row.deploy_now === 1,
      }));
  }

  /** `pdd check`처럼 요청을 쓰지 않는 명령은 파일을 만들지 않게 처음 쓸 때 열어요. */
  private opened(): DatabaseSync {
    if (!this.connection.isOpen) {
      mkdirSync(dirname(this.path), { recursive: true });
      this.connection.open();
      this.connection.exec(TABLE);
    }
    return this.connection;
  }
}

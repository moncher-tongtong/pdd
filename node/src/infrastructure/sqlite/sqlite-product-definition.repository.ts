import { ProductDefinitionRepository } from '../../features/product-definition/interfaces/product-definition-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteProductDefinitionRepository extends ProductDefinitionRepository {
  /** 받은 것이 그대로면 맵을 다시 계산하지 않게, 부를 때마다 같은 것을 내줘요. */
  private saved?: { value: unknown };

  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  save(value: unknown): void {
    // 빈 파일을 보내면 값이 없어요.
    this.database.run(
      "INSERT OR REPLACE INTO scan (kind, received_at, body) VALUES ('definition', ?, ?)",
      Date.now() / 1000,
      JSON.stringify(value ?? null),
    );
    this.saved = { value };
  }

  find(): { value: unknown } | undefined {
    if (!this.saved) {
      const [row] = this.database.all("SELECT body FROM scan WHERE kind = 'definition'");
      if (row) this.saved = { value: JSON.parse(row.body as string) as unknown };
    }
    return this.saved;
  }
}

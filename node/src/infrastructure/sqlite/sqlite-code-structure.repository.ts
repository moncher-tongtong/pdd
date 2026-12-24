import type { CodeStructure } from '../../features/code-structure/entities/code-structure.entity.js';
import { CodeStructureRepository } from '../../features/code-structure/interfaces/code-structure-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteCodeStructureRepository extends CodeStructureRepository {
  /** 받은 것이 그대로면 맵을 다시 계산하지 않게, 부를 때마다 같은 것을 내줘요. */
  private saved?: CodeStructure;

  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  save(structure: CodeStructure): void {
    this.database.run(
      "INSERT OR REPLACE INTO scan (kind, received_at, body) VALUES ('structure', ?, ?)",
      Date.now() / 1000,
      JSON.stringify(structure),
    );
    this.saved = structure;
  }

  find(): CodeStructure | undefined {
    if (!this.saved) {
      const [row] = this.database.all("SELECT body FROM scan WHERE kind = 'structure'");
      if (row) this.saved = JSON.parse(row.body as string) as CodeStructure;
    }
    return this.saved;
  }
}

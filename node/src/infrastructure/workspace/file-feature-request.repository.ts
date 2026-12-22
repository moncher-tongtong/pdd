import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FeatureRequest } from '../../features/feature-request/entities/feature-request.entity.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';

const FILE = 'request.json';

/** 요청마다 폴더를 하나씩 두고 그 안에 파일로 적어요. */
export class FileFeatureRequestRepository extends FeatureRequestRepository {
  constructor(private readonly root: string) {
    super();
  }

  save(request: FeatureRequest): void {
    const folder = join(this.root, request.id);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(this.root, '.gitignore'), '*\n');
    const draft = join(folder, `${FILE}.new`);
    writeFileSync(draft, JSON.stringify(request, null, 2));
    renameSync(draft, join(folder, FILE));
  }

  findAll(): FeatureRequest[] {
    return this.folders()
      .map((id) => JSON.parse(readFileSync(join(this.root, id, FILE), 'utf8')) as FeatureRequest)
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  remove(id: string): void {
    rmSync(join(this.root, id), { recursive: true, force: true });
  }

  private folders(): string[] {
    try {
      return readdirSync(this.root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
  }
}

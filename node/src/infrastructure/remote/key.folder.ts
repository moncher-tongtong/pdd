import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** 이 Mac에만 두는 열쇠의 폴더예요. */
export class KeyFolder {
  /** `missing`은 열쇠가 없을 때 사람에게 알릴 말이에요. */
  constructor(
    private readonly folder: string,
    private readonly missing: string,
  ) {}

  path(file: string): string {
    return join(this.folder, file);
  }

  read(file: string): string {
    try {
      return readFileSync(this.path(file), 'utf8');
    } catch (error) {
      throw new Error(this.missing, { cause: error });
    }
  }

  keep(file: string, content: string): void {
    mkdirSync(this.folder, { recursive: true, mode: 0o700 });
    // 있던 파일에 적으면 앞의 권한이 남아요.
    rmSync(this.path(file), { force: true });
    writeFileSync(this.path(file), content, { mode: 0o600 });
  }
}

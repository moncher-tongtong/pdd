import { spawnSync } from 'node:child_process';
import { copyFileSync, globSync, mkdtempSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * 테스트가 잰 커버리지에 시나리오가 잰 것을 더해요. Xcode는 돌릴 때마다 같은 파일에 새로 적어서, 그냥 두면 앞에서 돌린 테스트가 잰
 * 것이 사라져요.
 */
export class QaCoverage {
  private readonly before = new Map<string, { copy: string; measuredAt: Date }>();

  private readonly folder = mkdtempSync(join(tmpdir(), 'pdd-qa-coverage-'));

  constructor(private readonly derivedData: string) {
    for (const [index, path] of this.profiles().entries()) {
      const copy = join(this.folder, `${index}.profdata`);
      copyFileSync(path, copy);
      this.before.set(path, { copy, measuredAt: statSync(path).mtime });
    }
  }

  merge(): void {
    for (const path of this.profiles()) {
      const before = this.before.get(path);
      if (!before) continue;
      const { copy, measuredAt } = before;
      const { status, stderr } = spawnSync('xcrun', ['llvm-profdata', 'merge', copy, path, '-o', path], {
        encoding: 'utf8',
      });
      if (status !== 0) throw new Error(`커버리지를 합치지 못했어요: ${stderr}`);
      // 테스트한 다음 코드를 고쳤는지는 이 때로 알아봐요.
      utimesSync(path, measuredAt, measuredAt);
    }
    rmSync(this.folder, { recursive: true });
  }

  private profiles(): string[] {
    return globSync(join(this.derivedData, 'Build/ProfileData/*/Coverage.profdata'));
  }
}

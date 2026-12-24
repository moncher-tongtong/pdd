import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPOSITORY = 'https://github.com/moncher-tongtong/pdd.git';

const TEMPLATE = 'template/swift';

/** PDD 저장소의 이 버전 태그에서 템플릿 폴더만 받아 와요. 받지 못하면 없어요. */
export function fetchTemplate(version: string): string | undefined {
  const clone = mkdtempSync(join(tmpdir(), 'pdd-template-'));
  const fetched = [
    [
      'clone',
      '--quiet',
      '--depth',
      '1',
      '--branch',
      `v${version}`,
      '--filter=blob:none',
      '--sparse',
      REPOSITORY,
      clone,
    ],
    ['-C', clone, 'sparse-checkout', 'set', TEMPLATE],
  ].every((args) => spawnSync('git', args, { stdio: 'inherit' }).status === 0);
  return fetched ? join(clone, TEMPLATE) : undefined;
}

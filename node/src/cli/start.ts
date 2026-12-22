import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { localPackage } from './local.js';

export async function start(args: string[]): Promise<number> {
  parseArgs({ args });
  if (!localPackage(process.cwd())) {
    console.error(
      '이 폴더에 앱이 받은 PDD가 없어요. 앱 저장소 루트에서 `mise exec -- npm install`을 돌린 뒤 다시 해요.',
    );
    return 1;
  }
  return spawnSync('mise', ['run', 'start'], { stdio: 'inherit' }).status ?? 1;
}

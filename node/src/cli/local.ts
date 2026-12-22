import { realpathSync } from 'node:fs';
import { join } from 'node:path';

export const OWN_PACKAGE = realpathSync(join(import.meta.dirname, '..', '..'));

export function localPackage(appRepo: string): string | undefined {
  try {
    return realpathSync(join(appRepo, 'node_modules', '@moncher-tongtong', 'pdd'));
  } catch {
    return undefined;
  }
}

/** 전역으로 깐 `pdd`도 앱이 고정한 버전으로 돌게, 앱 저장소가 받아 둔 다른 PDD의 입구를 찾아요. */
export function pinnedMain(command: string): string | undefined {
  const local = command === 'init' ? undefined : localPackage(process.cwd());
  return !local || local === OWN_PACKAGE ? undefined : join(local, 'dist', 'main.js');
}

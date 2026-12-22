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

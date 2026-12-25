import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

/** 고른 폴더의 앱 저장소를 찾아요. 나눠 받은 작업 폴더(git worktree)면 원래 저장소예요. */
export function look(folder: string): { folder: string; name: string } | { problem: string } {
  if (!existsSync(folder)) return { problem: `폴더를 찾을 수 없어요: ${folder}` };
  const at = realpathSync.native(folder);
  const git = join(at, '.git');
  const [, origin] =
    (statSync(git, { throwIfNoEntry: false })?.isFile() &&
      /^gitdir: (.+)\/\.git\/worktrees\/[^/]+$/m.exec(readFileSync(git, 'utf8'))) ||
    [];
  const app = origin ? realpathSync.native(resolve(at, origin)) : at;
  if (!existsSync(join(app, 'product', 'map.json')))
    return { problem: `Nod로 만드는 앱의 폴더가 아니에요. product/map.json이 없어요: ${app}` };
  return { folder: app, name: basename(app).normalize('NFC') };
}

/** 이어 둔 폴더에서 지금 일할 수 없는 까닭이에요. 외장 디스크처럼 다시 돌아오기도 해서 볼 때마다 다시 봐요. */
export const gone = (folder: string): string | undefined =>
  existsSync(folder) ? undefined : '폴더가 없어졌어요. 옮겼으면 프로젝트의 설정에서 폴더를 다시 골라 주세요.';

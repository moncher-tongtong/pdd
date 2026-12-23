import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';

export const MISSING = 'Codex를 켜지 못했어요. ChatGPT 앱이나 codex 명령이 깔려 있는지 봐요.';

export const UNFINISHED = 'Codex가 답을 마치지 못했어요.';

/** ChatGPT 앱에 함께 들어 있는 것이에요. 터미널에 따로 깔지 않으면 PATH에는 없어요. */
const BUNDLED = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';

export function codexCommand(): string {
  const folders = (process.env.PATH ?? '').split(delimiter);
  return folders.some((folder) => existsSync(join(folder, 'codex'))) ? 'codex' : BUNDLED;
}

/** 이 컴퓨터에 깔거나 정해 둔 플러그인, 훅, 알림과 웹 검색을 쓰지 않아요. */
export const OWN_TOOLS_ONLY = [
  ...['web_search="disabled"', 'notify=[]'].flatMap((setting) => ['-c', setting]),
  ...['apps', 'plugins', 'hooks'].flatMap((feature) => ['--disable', feature]),
];

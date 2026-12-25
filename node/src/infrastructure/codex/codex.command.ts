import { existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

export const MISSING = 'Codex를 실행하지 못했어요. ChatGPT 앱이나 codex 명령이 설치돼 있는지 확인해 주세요.';

export const UNFINISHED = 'Codex가 답을 마치지 못했어요.';

export const PROFILE = 'pdd';

/** `codex app-server`에 처음 건네는 인사예요. */
export const INITIALIZE = {
  clientInfo: { name: 'pdd', title: 'PDD', version: '0.0.0' },
  capabilities: { experimentalApi: true },
};

/**
 * 작업 폴더와 시스템 도구, `readable`만 읽게 하는 설정이에요. Codex의 `read-only`와 `workspace-write`는 쓰는 것만 막아서,
 * 대화하는 팀원이 이 컴퓨터를 쓰는 사람의 키까지 읽어 달라고 할 수 있어요.
 */
export const confined = (folder: 'read' | 'write', readable: string[] = []): object => ({
  permissions: {
    [PROFILE]: {
      filesystem: {
        ':minimal': 'read',
        ':project_roots': folder,
        // git과 python3이 어디 있는지 적어 둔 파일이에요. 못 읽으면 부를 때마다 몇 초씩 다시 찾아요.
        ...Object.fromEntries(
          [join(realpathSync(tmpdir()), 'xcrun_db'), ...readable].map((path) => [path, 'read']),
        ),
      },
    },
  },
  // 읽을 수 없는 개인 설정을 찾으면 git이 멈춰요.
  shell_environment_policy: { set: { GIT_CONFIG_GLOBAL: '/dev/null' } },
});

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

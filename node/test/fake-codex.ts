import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** 진짜 Codex가 내놓은 줄이에요. 경로와 id, 계정에 딸린 것은 지웠어요. */
export const recorded = (name: string): string =>
  readFileSync(join(import.meta.dirname, 'recorded', `codex-${name}.jsonl`), 'utf8');

export interface FakeCodex {
  folder: string;
  /** 정한 줄을 내놓고 나서 받은 말을 끝까지 듣게 해요. */
  say: (lines: string, complaint?: string) => void;
  /** 마지막으로 불렀을 때 받은 것이에요. */
  received: (name: 'args' | 'stdin' | 'schema') => string;
  remove: () => void;
}

/** 진짜 Codex 대신 부를 명령을 PATH 맨 앞에 깔아요. */
export function fakeCodex(): FakeCodex {
  const folder = mkdtempSync(join(tmpdir(), 'pdd-fake-codex-'));
  vi.stubEnv('PATH', `${folder}:/bin:/usr/bin`);
  return {
    folder,
    say: (lines, complaint = '') => {
      writeFileSync(join(folder, 'lines'), lines.replaceAll('<사본>', folder));
      const script = `#!/bin/sh
echo "$@" > "${folder}/args"
while [ $# -gt 0 ]; do
  if [ "$1" = --output-schema ]; then cp "$2" "${folder}/schema"; fi
  shift
done
cat "${folder}/lines"
cat > "${folder}/stdin"
echo "${complaint}" >&2
`;
      writeFileSync(join(folder, 'codex'), script, { mode: 0o755 });
    },
    received: (name) => readFileSync(join(folder, name), 'utf8'),
    remove: () => {
      vi.unstubAllEnvs();
      rmSync(folder, { recursive: true });
    },
  };
}

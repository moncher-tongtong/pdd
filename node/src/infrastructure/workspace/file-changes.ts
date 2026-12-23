import type { FileChange } from '../../features/request-build/entities/request-build.entity.js';

const KINDS = [
  ['added', /^new file mode /m],
  ['deleted', /^deleted file mode /m],
  ['renamed', /^rename from /m],
] as const;

/** `git diff --numstat -z`와 `git diff --patch`를 파일마다 짝지어요. 둘은 파일을 같은 순서로 내놓아요. */
export function fileChanges(counts: string, patches: string): FileChange[] {
  // 줄의 내용은 늘 `+`, `-`, 빈칸으로 시작해서 파일의 머리와 섞이지 않아요.
  const files = patches.split(/^diff --git /m).slice(1);
  const fields = counts.split('\0');
  return files.map((file) => {
    const [added, removed, name] = fields.shift()!.split('\t');
    // 옮긴 파일은 이름 자리가 비고 앞선 경로와 새 경로가 이어서 나와요.
    const [was, path] = name ? [undefined, name] : [fields.shift(), fields.shift()!];
    const start = file.search(/^@@/m);
    const head = start < 0 ? file : file.slice(0, start);
    return {
      path,
      was,
      kind: KINDS.find(([, mark]) => mark.test(head))?.[0] ?? 'modified',
      // 글이 아닌 파일은 줄 수 자리에 `-`가 나와요.
      added: Number(added) || 0,
      removed: Number(removed) || 0,
      patch: start < 0 ? '' : file.slice(start).trimEnd(),
    };
  });
}

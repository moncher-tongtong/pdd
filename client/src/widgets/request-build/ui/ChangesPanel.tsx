import { X } from 'lucide-react';
import { useBuildChanges } from '@/entities/request-build';
import type { FileChange } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Loading } from '@/shared/ui/Loading';
import { Head } from '@/shared/ui/panel';
import { BuildChip } from './BuildChip';

const LINES: Record<string, string> = { '+': 'diff-add', '-': 'diff-remove', '@': 'diff-place' };

/** 목록 옆에서 만들면서 바뀐 파일을 PR처럼 봐요. */
export function ChangesPanel({ requestId, label }: { requestId: string; label?: string }) {
  const { data: files, error, isPending } = useBuildChanges(requestId);
  return (
    <aside className="panel chat-panel changes-panel" aria-label={UI.build.changes}>
      <div className="panel-close">
        <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = ROUTES.requests)} />
      </div>
      <Head kicker={files ? UI.build.changed(files.length) : UI.build.changes}>
        {label} <BuildChip requestId={requestId} />
      </Head>
      {error instanceof Error && <p role="alert">{error.message}</p>}
      {isPending && <Loading />}
      <div className="changes">
        {files?.map((file) => (
          <File key={file.path} file={file} />
        ))}
      </div>
    </aside>
  );
}

function File({ file: { path, was, kind, added, removed, patch } }: { file: FileChange }) {
  const name = (
    <>
      <code>{was ? `${was} → ${path}` : path}</code>
      {kind !== 'modified' && <small>{UI.build.changeKinds[kind]}</small>}
      <span className="diff-count">
        {added > 0 && <span className="diff-add">+{added}</span>}
        {removed > 0 && <span className="diff-remove">−{removed}</span>}
      </span>
    </>
  );
  if (!patch) return <div className="change">{name}</div>;
  return (
    <details>
      <summary className="change">{name}</summary>
      <pre>
        {patch.split('\n').map((line, index) => (
          <span key={index} className={LINES[line[0]]}>
            {line}
          </span>
        ))}
      </pre>
    </details>
  );
}

import { BookOpen, CircleAlert, FileText, Pencil, Terminal, X } from 'lucide-react';
import { useBuildSteps } from '@/entities/request-build';
import type { BuildStep } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Head } from '@/shared/ui/panel';
import { BuildChip } from './BuildChip';

const ICONS = { skill: BookOpen, read: FileText, edit: Pencil, run: Terminal, failed: CircleAlert };

/** 목록 옆에서 에이전트가 만들면서 한 일을 차례로 봐요. 맨 아래를 보고 있으면 새로 한 일을 따라가요. */
export function BuildPanel({ requestId, label }: { requestId: string; label?: string }) {
  const { data: steps, error } = useBuildSteps(requestId);
  return (
    <aside className="panel chat-panel" aria-label={UI.build.steps}>
      <div className="panel-close">
        <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = ROUTES.requests)} />
      </div>
      <Head kicker={UI.build.steps}>
        {label} <BuildChip requestId={requestId} />
      </Head>
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <div className="build-steps">
        <ol>
          {steps?.map((step, index) => (
            <li key={index} className={`build-${step.kind}`}>
              <Step step={step} />
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}

function Step({ step: { at, kind, text, detail } }: { step: BuildStep }) {
  if (kind === 'say') return <p>{text}</p>;
  if (kind === 'stage')
    return (
      <>
        <strong>{text}</strong>
        <time>{new Date(at * 1000).toLocaleTimeString('ko-KR')}</time>
      </>
    );
  const Icon = ICONS[kind];
  const line = (
    <>
      <Icon size={14} aria-label={UI.build.kinds[kind]} />
      <code>{text}</code>
    </>
  );
  if (!detail) return <div>{line}</div>;
  return (
    <details>
      <summary>{line}</summary>
      <pre>{detail}</pre>
    </details>
  );
}

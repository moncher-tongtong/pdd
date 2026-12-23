import { X } from 'lucide-react';
import { useBuild, useBuildSteps } from '@/entities/request-build';
import type { BuildStep } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { Elapsed } from '@/shared/ui/Elapsed';
import { IconButton } from '@/shared/ui/IconButton';
import { Loading } from '@/shared/ui/Loading';
import { Head } from '@/shared/ui/panel';
import { Spinner } from '@/shared/ui/Spinner';
import { BuildChip } from './BuildChip';
import { StepText } from './StepText';

/** 목록 옆에서 에이전트가 만들면서 한 일을 차례로 봐요. 맨 아래를 보고 있으면 새로 한 일을 따라가요. */
export function BuildPanel({ requestId, label }: { requestId: string; label?: string }) {
  const { data: steps, error, isPending } = useBuildSteps(requestId);
  const { data: build } = useBuild(requestId);
  return (
    <aside className="panel chat-panel" aria-label={UI.build.steps}>
      <div className="panel-close">
        <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = ROUTES.requests)} />
      </div>
      <Head kicker={UI.build.steps}>
        {label} <BuildChip requestId={requestId} />
      </Head>
      {error instanceof Error && <p role="alert">{error.message}</p>}
      {isPending && <Loading />}
      <div className="build-steps">
        <ol>
          {steps?.map((step, index) => (
            <li key={index} className={`build-${step.kind}`}>
              <Step step={step} />
            </li>
          ))}
          {build && build.state !== 'none' && build.doing && (
            <li className="working">
              <Spinner />
              {UI.build.states[build.state]}
              {build.startedAt && <Elapsed since={build.startedAt} />}
            </li>
          )}
        </ol>
      </div>
    </aside>
  );
}

function Step({ step }: { step: BuildStep }) {
  const { at, kind, text, detail } = step;
  if (kind === 'say') return <p>{text}</p>;
  if (kind === 'stage')
    return (
      <>
        <strong>{text}</strong>
        <time>{new Date(at * 1000).toLocaleTimeString('ko-KR')}</time>
      </>
    );
  const line = <StepText step={step} />;
  if (!detail) return <div>{line}</div>;
  return (
    <details>
      <summary>{line}</summary>
      <pre>{detail}</pre>
    </details>
  );
}

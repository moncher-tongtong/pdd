import { Hammer } from 'lucide-react';
import { useBuild } from '@/entities/request-build';
import { usePostBuild } from '@/shared/api/generated/request-build/request-build';
import { UI } from '@/shared/config/ui';

/** 확정한 PRD를 앱으로 만드는 일이 어디까지 왔는지 보여 줘요. */
export function RequestBuild({ requestId }: { requestId: string }) {
  const { data, refetch } = useBuild(requestId);
  const build = usePostBuild({ mutation: { onSettled: () => refetch() } });
  if (!data || data.state === 'none') return null;
  const { state, doing, problem, branch } = data;
  return (
    <section className="req-build" aria-label={UI.build.title}>
      <p>
        {UI.build.title}
        <span className={`chip ${state === 'built' ? 's-pass' : ''}`}>{UI.build.states[state]}</span>
        {branch && <code>{branch}</code>}
      </p>
      {doing && (
        <p role="status" className="fm-muted">
          {doing}
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      {(state === 'ready' || state === 'stopped') && (
        <button
          className="fm-button"
          disabled={build.isPending}
          onClick={() => build.mutate({ id: requestId })}
        >
          <Hammer size={14} />
          {state === 'ready' ? UI.build.start : UI.build.retry}
        </button>
      )}
    </section>
  );
}

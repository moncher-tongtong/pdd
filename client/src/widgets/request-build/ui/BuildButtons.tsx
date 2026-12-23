import { GitMerge, Hammer, ListTree } from 'lucide-react';
import { useBuild } from '@/entities/request-build';
import { usePostBuild, usePostBuildMerge } from '@/shared/api/generated/request-build/request-build';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';

/** 만들지 않은 요청은 만들게 하고, 그 뒤로는 과정을 보게 해요. 저절로 합치지 못한 것은 여기서 합쳐요. */
export function BuildButtons({ requestId, open }: { requestId: string; open: boolean }) {
  const { data, refetch } = useBuild(requestId);
  const mutation = { onSettled: () => refetch() };
  const build = usePostBuild({ mutation });
  const merge = usePostBuildMerge({ mutation });
  if (!data || data.state === 'none') return null;
  const { state } = data;
  return (
    <>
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
      {state === 'built' && (
        <button
          className="fm-button"
          disabled={merge.isPending}
          onClick={() => merge.mutate({ id: requestId })}
        >
          <GitMerge size={14} />
          {UI.build.merge}
        </button>
      )}
      {state !== 'ready' && (
        <a className="fm-button" href={ROUTES.build(requestId)} aria-current={open || undefined}>
          <ListTree size={14} />
          {UI.build.seeSteps}
        </a>
      )}
    </>
  );
}

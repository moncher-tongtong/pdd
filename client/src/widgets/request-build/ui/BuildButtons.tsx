import { Hammer, ListTree } from 'lucide-react';
import { useBuild } from '@/entities/request-build';
import { usePostBuild } from '@/shared/api/generated/request-build/request-build';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';

/** 만들지 않은 요청은 만들게 하고, 만든 요청은 과정을 보게 해요. 멈춘 요청은 둘 다 해요. */
export function BuildButtons({ requestId, open }: { requestId: string; open: boolean }) {
  const { data, refetch } = useBuild(requestId);
  const build = usePostBuild({ mutation: { onSettled: () => refetch() } });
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
      {state !== 'ready' && (
        <a className="fm-button" href={ROUTES.build(requestId)} aria-current={open || undefined}>
          <ListTree size={14} />
          {UI.build.seeSteps}
        </a>
      )}
    </>
  );
}

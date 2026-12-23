import { Hammer } from 'lucide-react';
import { useBuild } from '@/entities/request-build';
import { usePostBuild } from '@/shared/api/generated/request-build/request-build';
import { UI } from '@/shared/config/ui';

/** 아직 만들지 않았거나 만들다 멈춘 요청에만 나와요. */
export function BuildButton({ requestId }: { requestId: string }) {
  const { data, refetch } = useBuild(requestId);
  const build = usePostBuild({ mutation: { onSettled: () => refetch() } });
  if (data?.state !== 'ready' && data?.state !== 'stopped') return null;
  return (
    <button className="fm-button" disabled={build.isPending} onClick={() => build.mutate({ id: requestId })}>
      <Hammer size={14} />
      {data.state === 'ready' ? UI.build.start : UI.build.retry}
    </button>
  );
}

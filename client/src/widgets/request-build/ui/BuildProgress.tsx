import { useBuild } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';

/** 만드는 동안 에이전트가 하는 말, 멈춘 까닭, 만든 것이 있는 곳을 보여 줘요. */
export function BuildProgress({ requestId }: { requestId: string }) {
  const { data } = useBuild(requestId);
  if (data?.doing)
    return (
      <p role="status" className="fm-muted">
        {data.doing}
      </p>
    );
  if (data?.problem)
    return (
      <p role="alert" className="req-problem">
        {data.problem}
      </p>
    );
  return data?.branch && <p className="fm-muted">{UI.build.branch(data.branch)}</p>;
}

import { useBuild } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';
import { Elapsed } from '@/shared/ui/Elapsed';
import { StepText } from './StepText';

/** 만들거나 합치는 동안 방금 한 일과 흐른 시간, 멈춘 까닭, 만든 것이 있는 곳을 보여 줘요. */
export function BuildProgress({ requestId }: { requestId: string }) {
  const { data } = useBuild(requestId);
  if (data?.doing)
    return (
      <p role="status" className="fm-muted working">
        <span className="working-text">
          <StepText step={data.doing} />
        </span>
        {data.startedAt && <Elapsed since={data.startedAt} />}
      </p>
    );
  if (data?.problem) {
    const waiting = data.state === 'asking';
    return (
      <p role={waiting ? 'status' : 'alert'} className={`req-problem ${waiting ? 'fm-muted' : ''}`}>
        {data.problem}
      </p>
    );
  }
  if (!data?.branch) return null;
  return (
    <p className="fm-muted req-problem">
      {data.held && `${data.held}\n`}
      {UI.build.branch(data.branch)}
    </p>
  );
}

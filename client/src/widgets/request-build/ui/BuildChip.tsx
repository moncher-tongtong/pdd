import { useBuild } from '@/entities/request-build';
import { UI } from '@/shared/config/ui';
import { Spinner } from '@/shared/ui/Spinner';

/** 확정한 PRD를 앱으로 만드는 일이 어디까지 왔는지 요청의 이름 옆에 보여 줘요. */
export function BuildChip({ requestId }: { requestId: string }) {
  const { data } = useBuild(requestId);
  if (!data || data.state === 'none') return null;
  return (
    <span className={`chip ${data.state === 'merged' ? 's-pass' : ''}`}>
      {data.doing && <Spinner />}
      {UI.build.states[data.state]}
    </span>
  );
}

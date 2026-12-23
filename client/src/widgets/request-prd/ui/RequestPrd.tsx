import { useEffect } from 'react';
import { useTasks } from '@/entities/task';
import { useChat } from '@/entities/request-chat';
import { usePrd } from '@/entities/request-prd';
import { ChooseDeploy } from '@/features/choose-deploy';
import { usePostPrd } from '@/shared/api/generated/request-prd/request-prd';
import { UI } from '@/shared/config/ui';
import { ListSection } from '@/shared/ui/panel';
import { PrdDocument } from './PrdDocument';

/** 대화에서 정한 것을 요청에 붙여 보여 줘요. 에이전트가 답을 마칠 때마다 서버가 다시 적은 것을 받아요. 확정한 뒤의 상태는 요청의 이름 옆에 나와요. */
export function RequestPrd({ requestId, open }: { requestId: string; open: boolean }) {
  const { data: chat } = useChat(requestId);
  const { data, refetch } = usePrd(requestId);
  const { data: tasks } = useTasks();
  const rewrite = usePostPrd({ mutation: { onSuccess: () => refetch() } });
  useEffect(() => {
    if (chat?.state === 'ready') void refetch();
  }, [chat?.state, refetch]);
  if (!data || data.state === 'new') return null;
  const { state, problem, prd, left } = data;
  const waiting = tasks?.some((item) => item.requestId === requestId && item.state === 'waiting');
  const shown = state === 'settled' ? waiting && 'waiting' : state;
  return (
    <details className="prd" open={open}>
      <summary>
        {UI.prd.title}
        {shown && (
          <span className="chip">
            {shown === 'open' ? UI.prd.leftCount(left.length) : UI.prd.states[shown]}
          </span>
        )}
      </summary>
      {problem && (
        <div className="prd-problem">
          <p role="alert">{problem}</p>
          <button
            className="fm-button"
            disabled={rewrite.isPending}
            onClick={() => rewrite.mutate({ id: requestId })}
          >
            {UI.prd.retry}
          </button>
        </div>
      )}
      <ListSection
        title={UI.prd.left}
        items={left.map((text) => (
          <li key={text}>{text}</li>
        ))}
      />
      {prd && (
        <>
          <PrdDocument prd={prd} />
          <ChooseDeploy requestId={requestId} />
        </>
      )}
    </details>
  );
}

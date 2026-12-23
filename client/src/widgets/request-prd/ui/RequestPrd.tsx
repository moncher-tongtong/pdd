import { useEffect } from 'react';
import { useTasks } from '@/entities/task';
import { ChatWork, useChat } from '@/entities/request-chat';
import { usePrd } from '@/entities/request-prd';
import { ChooseDeploy } from '@/features/choose-deploy';
import { usePostPrd } from '@/shared/api/generated/request-prd/request-prd';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { ListSection } from '@/shared/ui/panel';
import { Spinner } from '@/shared/ui/Spinner';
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
  const working = chat && <ChatWork chat={chat} />;
  if (!data || data.state === 'new') return working;
  const { state, problem, prd, left } = data;
  const waiting = tasks?.some((item) => item.requestId === requestId && item.state === 'waiting');
  const shown = state === 'settled' ? waiting && 'waiting' : state;
  return (
    <>
      {working}
      <details className="prd" open={open}>
        <summary>
          {UI.prd.title}
          {shown && (
            <span className="chip">
              {shown === 'writing' && <Spinner />}
              {shown === 'open' ? UI.prd.leftCount(left.length) : UI.prd.states[shown]}
            </span>
          )}
        </summary>
        {problem && (
          <div className="prd-problem">
            <p role="alert">{problem}</p>
            <ActionButton
              busy={rewrite.isPending}
              disabled={rewrite.isPending}
              onClick={() => rewrite.mutate({ id: requestId })}
            >
              {UI.prd.retry}
            </ActionButton>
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
    </>
  );
}

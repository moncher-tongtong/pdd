import { useEffect, useRef } from 'react';
import { useTasks } from '@/entities/task';
import { ChatWork, useChat } from '@/entities/request-chat';
import { usePrd } from '@/entities/request-prd';
import { ChooseDeploy } from '@/features/choose-deploy';
import { PrdForm } from '@/features/edit-prd';
import { usePostPrd } from '@/shared/api/generated/request-prd/request-prd';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { ListSection } from '@/shared/ui/panel';
import { Spinner } from '@/shared/ui/Spinner';
import { PrdDocument } from './PrdDocument';

/** 대화에서 정한 것을 요청에 붙여 보여 줘요. 에이전트가 답을 마칠 때마다 서버가 다시 적은 것을 받아요. 확정한 뒤의 상태는 요청의 이름 옆에 나와요. */
export function RequestPrd({
  requestId,
  open,
  editing,
  onEdited,
}: {
  requestId: string;
  open: boolean;
  editing: boolean;
  /** 고친 것을 저장하거나 그만둘 때 불러요. */
  onEdited: () => void;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const { data: chat } = useChat(requestId);
  const { data, refetch } = usePrd(requestId);
  const { data: tasks } = useTasks();
  const rewrite = usePostPrd({ mutation: { onSuccess: () => refetch() } });
  useEffect(() => {
    if (chat?.state === 'ready') void refetch();
  }, [chat?.state, refetch]);
  // 고친 뒤에도 펼쳐 두고 볼 수 있게, 접고 펴는 것은 브라우저에 맡기고 열기만 해요.
  useEffect(() => {
    if (editing) details.current!.open = true;
  }, [editing]);
  const working = chat && <ChatWork chat={chat} />;
  if (!data || data.state === 'new') return working;
  const { state, problem, prd, version, left, waiting } = data;
  const confirming = tasks?.some(
    (item) => item.requestId === requestId && item.kind === 'prd' && item.state === 'waiting',
  );
  const shown = state === 'settled' ? confirming && 'waiting' : state;
  return (
    <>
      {working}
      <details ref={details} className="prd" open={open}>
        <summary>
          {UI.prd.title}
          {shown && (
            <span className="chip">
              {shown === 'writing' && <Spinner />}
              {shown === 'open' ? UI.prd.leftCount(left.length + waiting.length) : UI.prd.states[shown]}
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
        {editing ? (
          <PrdForm requestId={requestId} prd={prd!} version={version!} onDone={onEdited} />
        ) : (
          <>
            <ListSection
              title={UI.prd.left}
              items={left.map((text) => (
                <li key={text}>{text}</li>
              ))}
            />
            <ListSection
              title={UI.prd.waiting}
              items={waiting.map((question) => (
                <li key={question}>{question}</li>
              ))}
            />
            {prd && (
              <>
                <PrdDocument prd={prd} />
                <ChooseDeploy requestId={requestId} />
              </>
            )}
          </>
        )}
      </details>
    </>
  );
}

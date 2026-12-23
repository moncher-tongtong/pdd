import { Lightbulb, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { RequestCard, useRequests } from '@/entities/feature-request';
import { DeletePrd } from '@/features/shape-idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import type { BuildAddress } from '@/shared/lib/route';
import { Loading } from '@/shared/ui/Loading';
import { PanelLink } from '@/shared/ui/PanelLink';
import { ChatPanel } from '@/widgets/chat-panel';
import { BuildButtons, BuildChip, BuildPanel, BuildProgress, ChangesPanel } from '@/widgets/request-build';
import { EditPrd, RequestPrd } from '@/widgets/request-prd';

/** 컨펌한 아이디어의 PRD를 봐요. 옆에 대화나 만드는 과정, 바뀐 파일을 열어요. */
export function RequestsPage({ talking, building }: { talking?: string; building?: BuildAddress }) {
  const { data: requests, error, isPending } = useRequests();
  const [editing, setEditing] = useState<string>();
  const labelOf = (request: string) => requests?.find(({ id }) => id === request)?.label;
  return (
    <div className="req-page">
      <div className="req-main">
        <section aria-label={UI.request.list}>
          {error instanceof Error && <p role="alert">{error.message}</p>}
          {isPending && <Loading />}
          {requests?.length === 0 && <p className="fm-muted">{UI.request.empty}</p>}
          {requests?.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              state={<BuildChip requestId={request.id} />}
              prd={
                <>
                  <RequestPrd
                    requestId={request.id}
                    open={request.id === talking}
                    editing={request.id === editing}
                    onEdited={() => setEditing(undefined)}
                  />
                  <BuildProgress requestId={request.id} />
                </>
              }
            >
              <BuildButtons
                requestId={request.id}
                open={request.id === building?.request ? building.view : undefined}
              />
              <PanelLink
                icon={MessageCircle}
                label={UI.chat.open}
                to={ROUTES.chat(ROUTES.requests, request.id)}
                back={ROUTES.requests}
                open={request.id === talking}
              />
              <a className="fm-button" href={ROUTES.idea(request.id)}>
                <Lightbulb size={14} />
                {UI.request.idea}
              </a>
              {request.id !== editing && (
                <EditPrd requestId={request.id} onOpen={() => setEditing(request.id)} />
              )}
              <DeletePrd requestId={request.id} />
            </RequestCard>
          ))}
        </section>
      </div>
      {talking && (
        <ChatPanel key={talking} requestId={talking} label={labelOf(talking)} back={ROUTES.requests} />
      )}
      {building?.view === 'build' && (
        <BuildPanel key={building.request} requestId={building.request} label={labelOf(building.request)} />
      )}
      {building?.view === 'changes' && (
        <ChangesPanel key={building.request} requestId={building.request} label={labelOf(building.request)} />
      )}
    </div>
  );
}

import { Lightbulb, MessageCircle, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { RequestCard, useRequests } from '@/entities/feature-request';
import { DeletePrd } from '@/features/edit-prd';
import { JoinWork, WorkForm } from '@/features/start-work';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import type { BuildAddress } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Loading } from '@/shared/ui/Loading';
import { Head } from '@/shared/ui/panel';
import { PanelLink } from '@/shared/ui/PanelLink';
import { ChatPanel } from '@/widgets/chat-panel';
import { BuildButtons, BuildChip, BuildPanel, BuildProgress, ChangesPanel } from '@/widgets/request-build';
import { EditPrd, RequestPrd } from '@/widgets/request-prd';

/** 컨펌한 아이디어와 바로 시작한 작업의 PRD를 봐요. 옆에 대화나 만드는 과정, 바뀐 파일을 열어요. */
export function RequestsPage({ opened, building }: { opened?: string; building?: BuildAddress }) {
  const { data: requests, error, isPending } = useRequests();
  const [editing, setEditing] = useState<string>();
  const starting = ROUTES.chat(ROUTES.requests, opened ?? '') === ROUTES.newWork;
  const talking = starting ? undefined : opened;
  const labelOf = (request: string) => requests?.find(({ id }) => id === request)?.label;
  return (
    <div className="req-page">
      <div className="req-main">
        <section aria-label={UI.request.list}>
          <PanelLink
            icon={Plus}
            label={UI.request.start}
            to={ROUTES.newWork}
            back={ROUTES.requests}
            open={starting}
          />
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
              {request.direct ? (
                <JoinWork requestId={request.id} />
              ) : (
                <a className="fm-button" href={ROUTES.idea(request.id)}>
                  <Lightbulb size={14} />
                  {UI.request.idea}
                </a>
              )}
              {request.id !== editing && (
                <EditPrd requestId={request.id} onOpen={() => setEditing(request.id)} />
              )}
              <DeletePrd request={request} />
            </RequestCard>
          ))}
        </section>
      </div>
      {/* 다른 PRD를 보고 와도 적던 것이 남게 감추기만 해요. */}
      <aside className="panel" aria-label={UI.request.start} hidden={!starting}>
        <div className="panel-close">
          <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = ROUTES.requests)} />
        </div>
        <Head kicker={UI.request.list}>{UI.request.start}</Head>
        <WorkForm />
      </aside>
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

import { Lightbulb, MessageCircle } from 'lucide-react';
import { RequestCard, useRequests } from '@/entities/feature-request';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { ChatPanel } from '@/widgets/chat-panel';
import { BuildButtons, BuildChip, BuildPanel, BuildProgress } from '@/widgets/request-build';
import { RequestPrd } from '@/widgets/request-prd';

/** 컨펌한 아이디어의 PRD를 봐요. 옆에 대화나 만드는 과정을 열어요. */
export function RequestsPage({ talking, building }: { talking?: string; building?: string }) {
  const { data: requests, error } = useRequests();
  const labelOf = (request: string) => requests?.find(({ id }) => id === request)?.label;
  return (
    <div className="req-page">
      <div className="req-main">
        <section aria-label={UI.request.list}>
          {error instanceof Error && <p role="alert">{error.message}</p>}
          {requests?.length === 0 && <p className="fm-muted">{UI.request.empty}</p>}
          {requests?.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              state={<BuildChip requestId={request.id} />}
              prd={
                <>
                  <RequestPrd requestId={request.id} open={request.id === talking} />
                  <BuildProgress requestId={request.id} />
                </>
              }
            >
              <BuildButtons requestId={request.id} open={request.id === building} />
              <a
                className="fm-button"
                href={ROUTES.chat(ROUTES.requests, request.id)}
                aria-current={request.id === talking || undefined}
              >
                <MessageCircle size={14} />
                {UI.chat.open}
              </a>
              <a className="fm-button" href={ROUTES.idea(request.id)}>
                <Lightbulb size={14} />
                {UI.request.idea}
              </a>
            </RequestCard>
          ))}
        </section>
      </div>
      {talking && (
        <ChatPanel key={talking} requestId={talking} label={labelOf(talking)} back={ROUTES.requests} />
      )}
      {building && <BuildPanel key={building} requestId={building} label={labelOf(building)} />}
    </div>
  );
}

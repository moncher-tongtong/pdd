import { Lightbulb, MessageCircle } from 'lucide-react';
import { RequestCard, useRequests } from '@/entities/feature-request';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { ChatPanel } from '@/widgets/chat-panel';
import { BuildButton, BuildChip, BuildProgress } from '@/widgets/request-build';
import { RequestPrd } from '@/widgets/request-prd';

/** 컨펌한 아이디어의 PRD를 봐요. 이야기할 것을 고르면 옆에 대화가 열려요. */
export function RequestsPage({ talking }: { talking?: string }) {
  const { data: requests, error } = useRequests();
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
              <BuildButton requestId={request.id} />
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
        <ChatPanel
          key={talking}
          requestId={talking}
          label={requests?.find(({ id }) => id === talking)?.label}
          back={ROUTES.requests}
        />
      )}
    </div>
  );
}

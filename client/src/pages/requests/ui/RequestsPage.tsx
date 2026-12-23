import { MessageCircle } from 'lucide-react';
import { RequestCard, useRequests } from '@/entities/feature-request';
import { RequestForm } from '@/features/request-feature';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { ChatPanel } from '@/widgets/chat-panel';
import { RequestPrd } from '@/widgets/request-prd';

/** 새 기능을 요청하고 받은 요청을 봐요. 이야기할 요청을 고르면 옆에 대화가 열려요. */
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
              prd={<RequestPrd requestId={request.id} open={request.id === talking} />}
            >
              <a
                className="fm-button"
                href={ROUTES.chat(ROUTES.requests, request.id)}
                aria-current={request.id === talking || undefined}
              >
                <MessageCircle size={14} />
                {UI.chat.open}
              </a>
            </RequestCard>
          ))}
        </section>
        <RequestForm />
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

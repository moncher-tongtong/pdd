import { RequestCard, useRequests } from '@/entities/feature-request';
import { RequestForm } from '@/features/request-feature';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';

/** 새 기능을 요청하고 받은 요청을 봐요. */
export function RequestsPage() {
  const { data: requests = [] } = useRequests();
  return (
    <div className="req-page">
      <section aria-label={UI.request.list}>
        {requests.length === 0 && <p className="fm-muted">{UI.request.empty}</p>}
        {requests.map((request) => (
          <RequestCard key={request.id} request={request}>
            <a href={ROUTES.chat(request.id)}>{UI.chat.open}</a>
          </RequestCard>
        ))}
      </section>
      <RequestForm />
    </div>
  );
}

import { useRequests } from '@/entities/feature-request';
import type { FeatureRequest } from '@/entities/feature-request';
import { RequestForm } from '@/features/request-feature';
import { UI } from '@/shared/config/ui';

/** 새 기능을 요청하고 받은 요청을 봐요. 나중에 요청한 것이 위에 와요. */
export function RequestsPage() {
  const { data: requests = [] } = useRequests();
  return (
    <div className="req-page">
      <section aria-label={UI.request.list}>
        {requests.length === 0 && <p className="fm-muted">{UI.request.empty}</p>}
        {requests.toReversed().map((request) => (
          <RequestCard key={request.id} request={request} />
        ))}
      </section>
      <RequestForm />
    </div>
  );
}

function RequestCard({ request: { label, idea, figma, deployNow, createdAt } }: { request: FeatureRequest }) {
  return (
    <article className="req-card" aria-label={label}>
      <header>
        <h2>{label}</h2>
        {deployNow && <span className="chip">{UI.request.fields.deployNow}</span>}
        <time className="fm-muted">{new Date(createdAt * 1000).toLocaleString('ko-KR')}</time>
      </header>
      <p className="req-idea">{idea}</p>
      {figma && (
        <a href={figma} target="_blank" rel="noreferrer">
          {UI.request.fields.figma}
        </a>
      )}
    </article>
  );
}

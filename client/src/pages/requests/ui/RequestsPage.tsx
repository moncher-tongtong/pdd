import { StepTrack, useRequests } from '@/entities/feature-request';
import type { FeatureRequest } from '@/entities/feature-request';
import { StateIcon } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { RequestActions } from '@/features/decide-request';
import { RequestForm } from '@/features/request-feature';
import { UI } from '@/shared/config/ui';

/** 새 기능을 요청하고, 요청이 배포될 때까지 어디에 있는지 보고 승인해요. 나중에 요청한 것이 위에 와요. */
export function RequestsPage({ view }: { view: MapView }) {
  const { data: requests = [] } = useRequests();
  return (
    <div className="req-page">
      <section aria-label={UI.request.list}>
        {requests.length === 0 && <p className="fm-muted">{UI.request.empty}</p>}
        {requests.toReversed().map((request) => (
          <RequestCard key={request.id} request={request} />
        ))}
      </section>
      <RequestForm view={view} />
    </div>
  );
}

function RequestCard({ request }: { request: FeatureRequest }) {
  const { id, label, can, rules, status, reason, verdicts, changes } = request;
  return (
    <article className="req-card" aria-label={label}>
      <header>
        <h2>{label}</h2>
        <span className={`chip ${status === 'failed' ? 's-fail' : status === 'done' ? 's-pass' : ''}`}>
          {UI.request.statuses[status]}
        </span>
      </header>
      <p>{can}</p>
      <StepTrack request={request} />
      {reason && <pre className="req-reason">{reason}</pre>}
      {verdicts && (
        <>
          <h3>{UI.request.verdicts}</h3>
          <ul className="req-verdicts">
            {verdicts.map(({ passed, note }, i) => (
              <li key={rules[i]}>
                <img src={`api/requests/${id}/screenshots/${i}`} alt="" loading="lazy" />
                <strong>
                  <StateIcon state={passed ? 'pass' : 'fail'} size={16} /> {rules[i]}
                </strong>
                <span className="fm-muted">{note}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {changes && (
        <>
          <h3>{UI.request.changes}</h3>
          <ul className="req-changes">
            {changes.map(({ kind, sign, label }) => (
              <li key={`${kind}/${sign}/${label}`}>
                <span className="fm-muted">
                  {UI.request.kinds[kind]} {UI.request.signs[sign]}
                </span>{' '}
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
      <RequestActions request={request} />
    </article>
  );
}

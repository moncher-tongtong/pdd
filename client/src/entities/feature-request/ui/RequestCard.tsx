import { PenTool } from 'lucide-react';
import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';
import { useDirectWorks } from '../api/useDirectWorks';
import type { FeatureRequest } from '../model/types';

export function RequestCard({
  request: { id, label, figma, place, deployNow, createdAt },
  state,
  prd,
  children,
}: {
  request: FeatureRequest;
  /** 이름 옆에 붙는 구현 상태예요. */
  state: ReactNode;
  /** 요청 아래에 붙는 PRD와 구현이에요. */
  prd: ReactNode;
  children: ReactNode;
}) {
  const { data: works } = useDirectWorks();
  const people = works?.find((work) => work.id === id)?.participants;
  return (
    <article className="req-card" aria-label={label}>
      <header>
        <h2>{label}</h2>
        {state}
        {place && <span className="chip">{place.label}</span>}
        {people && (
          <span className="chip" title={people.join(', ')}>
            {UI.idea.participantCount(people.length)}
          </span>
        )}
        {deployNow && <span className="chip">{UI.request.deployNow}</span>}
        <time className="fm-muted">{new Date(createdAt * 1000).toLocaleString('ko-KR')}</time>
      </header>
      {prd}
      <footer>
        {figma && (
          <a className="fm-button" href={figma} target="_blank" rel="noreferrer">
            <PenTool size={14} />
            {UI.request.figma}
          </a>
        )}
        {children}
      </footer>
    </article>
  );
}

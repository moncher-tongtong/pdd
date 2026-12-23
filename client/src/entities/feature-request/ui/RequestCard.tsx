import { PenTool } from 'lucide-react';
import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';
import type { FeatureRequest } from '../model/types';

export function RequestCard({
  request: { label, idea, figma, deployNow, createdAt },
  prd,
  children,
}: {
  request: FeatureRequest;
  /** 요청 아래에 붙는 PRD예요. */
  prd: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="req-card" aria-label={label}>
      <header>
        <h2>{label}</h2>
        {deployNow && <span className="chip">{UI.request.fields.deployNow}</span>}
        <time className="fm-muted">{new Date(createdAt * 1000).toLocaleString('ko-KR')}</time>
      </header>
      <p className="req-idea">{idea}</p>
      {prd}
      <footer>
        {figma && (
          <a className="fm-button" href={figma} target="_blank" rel="noreferrer">
            <PenTool size={14} />
            {UI.request.fields.figma}
          </a>
        )}
        {children}
      </footer>
    </article>
  );
}

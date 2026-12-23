import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';
import { Working } from '@/shared/ui/Working';
import type { Idea } from '../model/types';

/** 정리한 것이 있으면 처음 적은 말 대신 그 제안을 보여 줘요. */
export function IdeaCard({
  idea: { label, body, place, summary, author, createdAt, opinions, participants, stage, summarizingSince },
  children,
}: {
  idea: Idea;
  children: ReactNode;
}) {
  return (
    <article className="req-card" aria-label={label}>
      <header>
        <h2>{label}</h2>
        <span className={`chip ${stage === 'settled' ? 's-pass' : ''}`}>{UI.idea.stages[stage]}</span>
        {place && <span className="chip">{place.label}</span>}
        <span className="chip">{UI.idea.participantCount(participants.length)}</span>
        <span className="chip">{UI.idea.opinionCount(opinions.length)}</span>
        <span className="fm-muted req-when">
          {author} · {new Date(createdAt * 1000).toLocaleString('ko-KR')}
        </span>
      </header>
      <p className="req-idea">{summary?.proposal ?? body}</p>
      {summarizingSince && <Working since={summarizingSince}>{UI.idea.summarizing}</Working>}
      <footer>{children}</footer>
    </article>
  );
}

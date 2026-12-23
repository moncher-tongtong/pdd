import { FileText, Pencil, PenTool, X } from 'lucide-react';
import { useState } from 'react';
import { IdeaSummary } from '@/entities/idea';
import type { Idea } from '@/entities/idea';
import { IdeaForm } from '@/features/propose-idea';
import { Confirm, DeleteIdea, Opinion, OpinionForm, Summarize } from '@/features/shape-idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Head, ListSection, Section } from '@/shared/ui/panel';

export function IdeaPanel({ idea }: { idea: Idea }) {
  const { id, label, body, figma, place, author, summary, opinions, participants, confirmedBy } = idea;
  const [editing, setEditing] = useState(false);
  const mine = idea.mine && !confirmedBy;
  return (
    <aside className="panel idea-panel" aria-label={UI.idea.panel}>
      <div className="panel-close">
        <IconButton icon={X} label={UI.close} onClick={() => (window.location.hash = ROUTES.ideas)} />
      </div>
      <Head kicker={place?.label ?? UI.idea.panel}>{label}</Head>
      {confirmedBy && (
        <div className="idea-form">
          <p>{UI.idea.confirmedBy(confirmedBy)}</p>
          <a className="fm-button fm-primary" href={ROUTES.chat(ROUTES.requests, id)}>
            <FileText size={14} />
            {UI.idea.openPrd}
          </a>
        </div>
      )}
      {summary && <IdeaSummary summary={summary} />}
      {!confirmedBy && <Summarize idea={idea} />}
      <ListSection
        title={UI.idea.participants}
        items={participants.map((name) => (
          <li key={name}>{name}</li>
        ))}
      />
      {!confirmedBy && <Confirm idea={idea} />}
      <Section title={UI.idea.origin}>
        {editing ? (
          <IdeaForm idea={idea} onDone={() => setEditing(false)} />
        ) : (
          <>
            <p className="req-idea">{body}</p>
            <p className="panel-muted">{author}</p>
          </>
        )}
        <div className="idea-buttons">
          {figma && !editing && (
            <a className="fm-button" href={figma} target="_blank" rel="noreferrer">
              <PenTool size={14} />
              {UI.idea.fields.figma}
            </a>
          )}
          {mine && (
            <button className="fm-button" onClick={() => setEditing(!editing)}>
              {!editing && <Pencil size={14} />}
              {editing ? UI.cancel : UI.edit}
            </button>
          )}
          {mine && !editing && <DeleteIdea id={id} />}
        </div>
      </Section>
      <ListSection
        title={UI.idea.opinions}
        items={opinions.map((opinion) => (
          <Opinion key={opinion.id} idea={idea} opinion={opinion} />
        ))}
      />
      {!confirmedBy && <OpinionForm idea={idea} />}
    </aside>
  );
}

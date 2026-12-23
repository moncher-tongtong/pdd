import { MessagesSquare } from 'lucide-react';
import { IdeaCard, useIdeas } from '@/entities/idea';
import { IdeaForm } from '@/features/propose-idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IdeaPanel } from './IdeaPanel';

/** 의견을 모아 다듬는 자리예요. 컨펌한 것만 PRD로 넘어가요. */
export function IdeasPage({ opened }: { opened?: string }) {
  const { data: ideas, error } = useIdeas();
  const idea = ideas?.find(({ id }) => id === opened);
  return (
    <div className="req-page">
      <div className="req-main">
        <section aria-label={UI.pages.ideas}>
          {error instanceof Error && <p role="alert">{error.message}</p>}
          {ideas?.length === 0 && <p className="fm-muted">{UI.idea.empty}</p>}
          {ideas?.map((item) => (
            <IdeaCard key={item.id} idea={item}>
              <a
                className="fm-button"
                href={ROUTES.idea(item.id)}
                aria-current={item.id === opened || undefined}
              >
                <MessagesSquare size={14} />
                {UI.idea.show}
              </a>
            </IdeaCard>
          ))}
        </section>
        <IdeaForm />
      </div>
      {idea && <IdeaPanel key={idea.id} idea={idea} />}
    </div>
  );
}

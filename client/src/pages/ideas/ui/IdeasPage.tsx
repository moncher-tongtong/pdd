import { MessagesSquare, Plus, X } from 'lucide-react';
import { IdeaCard, useIdeas } from '@/entities/idea';
import { IdeaForm } from '@/features/propose-idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Loading } from '@/shared/ui/Loading';
import { Head } from '@/shared/ui/panel';
import { PanelLink } from '@/shared/ui/PanelLink';
import { IdeaPanel } from './IdeaPanel';

const close = (): void => {
  window.location.hash = ROUTES.ideas;
};

/** 의견을 모아 다듬는 자리예요. 컨펌한 것만 PRD로 넘어가요. */
export function IdeasPage({ opened }: { opened?: string }) {
  const { data: ideas, error, isPending } = useIdeas();
  const writing = ROUTES.idea(opened ?? '') === ROUTES.newIdea;
  const idea = ideas?.find(({ id }) => id === opened);
  return (
    <div className="req-page">
      <div className="req-main">
        <section aria-label={UI.pages.ideas}>
          <PanelLink
            icon={Plus}
            label={UI.idea.title}
            to={ROUTES.newIdea}
            back={ROUTES.ideas}
            open={writing}
          />
          {error instanceof Error && <p role="alert">{error.message}</p>}
          {isPending && <Loading />}
          {ideas?.length === 0 && <p className="fm-muted">{UI.idea.empty}</p>}
          {ideas?.map((item) => (
            <IdeaCard key={item.id} idea={item}>
              <PanelLink
                icon={MessagesSquare}
                label={UI.idea.show}
                to={ROUTES.idea(item.id)}
                back={ROUTES.ideas}
                open={item.id === opened}
              />
            </IdeaCard>
          ))}
        </section>
      </div>
      {/* 다른 아이디어를 보고 와도 적던 것이 남게 감추기만 해요. */}
      <aside className="panel" aria-label={UI.idea.title} hidden={!writing}>
        <div className="panel-close">
          <IconButton icon={X} label={UI.close} onClick={close} />
        </div>
        <Head kicker={UI.idea.panel}>{UI.idea.title}</Head>
        <IdeaForm onDone={close} />
      </aside>
      {idea && <IdeaPanel key={idea.id} idea={idea} />}
    </div>
  );
}

import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { useIdeas } from '@/entities/idea';
import type { Place } from '@/entities/idea';
import { IdeaForm } from '@/features/propose-idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Section } from '@/shared/ui/panel';

/** 맵에서 고른 자리에 붙은 아이디어를 보고, 새로 올려요. */
export function PlaceIdeas({ kind, id }: Place) {
  const { data: ideas } = useIdeas();
  const [writing, setWriting] = useState(false);
  // 목록이 늦게 와서 버튼이 밀리면 누르던 것이 빗나가요.
  if (!ideas) return null;
  const here = ideas.filter(({ place }) => place?.kind === kind && place.id === id);
  return (
    <Section
      title={UI.pages.ideas}
      count={here.length || undefined}
      action={
        <IconButton
          icon={Plus}
          label={UI.idea.title}
          pressed={writing}
          onClick={() => setWriting(!writing)}
        />
      }
    >
      {writing && <IdeaForm place={{ kind, id }} onDone={() => setWriting(false)} />}
      <ul>
        {here.map((idea) => (
          <li key={idea.id} className="panel-link">
            <a href={ROUTES.idea(idea.id)}>
              {idea.label}
              <span className={`panel-side ${idea.stage === 'settled' ? 's-pass' : ''}`}>
                {UI.idea.stages[idea.stage]}
              </span>
              <ChevronRight size={14} />
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

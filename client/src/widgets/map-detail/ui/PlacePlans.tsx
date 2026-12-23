import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useDirectWorks } from '@/entities/feature-request';
import { useIdeas } from '@/entities/idea';
import type { Idea } from '@/entities/idea';
import type { Place } from '@/entities/map';
import { IdeaForm } from '@/features/propose-idea';
import { WorkForm } from '@/features/start-work';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { IconButton } from '@/shared/ui/IconButton';
import { Section } from '@/shared/ui/panel';

type Plan = Pick<Idea, 'id' | 'label' | 'place' | 'stage'>;

/** 맵에서 고른 자리에 붙은 아이디어와 바로 시작한 작업을 보고, 새로 더해요. */
export function PlacePlans({ kind, id }: Place) {
  const { data: ideas } = useIdeas();
  const { data: works } = useDirectWorks();
  // 목록이 늦게 와서 버튼이 밀리면 누르던 것이 빗나가요.
  if (!ideas || !works) return null;
  const here = ({ place }: Plan): boolean => place?.kind === kind && place.id === id;
  const place = { kind, id };
  return (
    <>
      <Plans title={UI.pages.ideas} add={UI.idea.title} plans={ideas.filter(here)} to={ROUTES.idea}>
        {(close) => <IdeaForm place={place} onDone={close} />}
      </Plans>
      <Plans
        title={UI.request.works}
        add={UI.request.start}
        plans={works.filter(here)}
        to={(work) => ROUTES.chat(ROUTES.requests, work)}
      >
        {() => <WorkForm place={place} />}
      </Plans>
    </>
  );
}

function Plans({
  title,
  add,
  plans,
  to,
  children,
}: {
  title: string;
  add: string;
  plans: Plan[];
  to: (id: string) => string;
  /** 새로 적는 양식이에요. */
  children: (close: () => void) => ReactNode;
}) {
  const [writing, setWriting] = useState(false);
  return (
    <Section
      title={title}
      count={plans.length || undefined}
      action={<IconButton icon={Plus} label={add} pressed={writing} onClick={() => setWriting(!writing)} />}
    >
      {writing && children(() => setWriting(false))}
      <ul>
        {plans.map(({ id, label, stage }) => (
          <li key={id} className="panel-link">
            <a href={to(id)}>
              {label}
              <span className={`panel-side ${stage === 'settled' ? 's-pass' : ''}`}>
                {UI.idea.stages[stage]}
              </span>
              <ChevronRight size={14} />
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

import { FileText, Inbox, LayoutList, Lightbulb, Network, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTasks } from '@/entities/task';
import { StateIcon, worst } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';

function Item({
  href,
  current,
  icon,
  label,
  count,
}: {
  href: string;
  current: boolean;
  icon: ReactNode;
  label: string;
  count?: number;
}) {
  return (
    <a className="side-item" href={href} aria-current={current ? 'page' : undefined}>
      {icon}
      <span className="side-label">{label}</span>
      {count !== undefined && <span className="fm-muted">{count}</span>}
    </a>
  );
}

/** 볼 화면과 제품을 고르는 자리예요. 제품의 상태는 그 안의 기능 가운데 가장 나쁜 것이에요. */
export function Sidebar({ view, route, product }: { view: MapView; route: string; product?: string }) {
  const pages: string[] = [ROUTES.map, ROUTES.ideas, ROUTES.requests, ROUTES.queue, ROUTES.settings];
  const { data: tasks } = useTasks();
  return (
    <nav className="side">
      <div className="side-brand">
        <img src="favicon.svg" alt="" width={24} height={24} />
        <strong className="side-label">{view.title}</strong>
      </div>
      <div className="side-group">
        <Item
          href={ROUTES.features}
          current={!pages.includes(route) && !product}
          icon={<LayoutList size={16} />}
          label={UI.pages.features}
          count={view.features.length}
        />
        <Item
          href={ROUTES.map}
          current={route === ROUTES.map}
          icon={<Network size={16} />}
          label={UI.pages.map}
        />
        <Item
          href={ROUTES.ideas}
          current={route === ROUTES.ideas}
          icon={<Lightbulb size={16} />}
          label={UI.pages.ideas}
        />
        <Item
          href={ROUTES.requests}
          current={route === ROUTES.requests}
          icon={<FileText size={16} />}
          label={UI.pages.requests}
        />
        <Item
          href={ROUTES.queue}
          current={route === ROUTES.queue}
          icon={<Inbox size={16} />}
          label={UI.pages.queue}
          count={tasks?.filter(({ mine }) => mine).length || undefined}
        />
        <Item
          href={ROUTES.settings}
          current={route === ROUTES.settings}
          icon={<Users size={16} />}
          label={UI.pages.settings}
        />
      </div>
      {view.lines.map((line) => (
        <div key={line.id} className="side-group">
          <h2 title={line.goal}>{line.label}</h2>
          {view.products
            .filter((item) => item.line === line.id)
            .map((item) => {
              const features = view.features.filter((feature) => feature.product === item.id);
              return (
                <Item
                  key={item.id}
                  href={ROUTES.product(item.id)}
                  current={item.id === product}
                  icon={
                    <StateIcon
                      state={worst(features.map((feature) => feature.state)) ?? 'none'}
                      size={16}
                      strokeWidth={2}
                    />
                  }
                  label={item.label}
                  count={features.length}
                />
              );
            })}
        </div>
      ))}
    </nav>
  );
}

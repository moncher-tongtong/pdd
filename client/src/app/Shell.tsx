import type { ReactNode } from 'react';
import type { Charted, MapView, Remote } from '@/entities/map';
import { NotifyButton } from '@/features/notify';
import { ThemeButton } from '@/features/switch-theme';
import { FeaturesPage } from '@/pages/features';
import { IdeasPage } from '@/pages/ideas';
import { MapPage } from '@/pages/map';
import { QueuePage } from '@/pages/queue';
import { RequestsPage } from '@/pages/requests';
import { SettingsPage } from '@/pages/settings';
import { UI } from '@/shared/config/ui';
import { buildIn, chatIn, ideaIn, ROUTES, useRoute } from '@/shared/lib/route';
import { Working } from '@/shared/ui/Working';
import { Sidebar } from '@/widgets/sidebar';

function ranAt(seconds: number): string {
  const time = new Date(seconds * 1000);
  const two = (value: number): string => String(value).padStart(2, '0');
  const day = `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
  return `${day} ${two(time.getHours())}:${two(time.getMinutes())}`;
}

/** 문제가 있으면 화면 위에 보여요. 그릴 수 없을 만큼 틀렸으면 문제만 보여요. */
export function Shell({
  charted: { problems, map },
  remote,
  lost,
}: {
  charted: Charted;
  remote?: Remote;
  /** 서버와 끊겨서 지금 보이는 것이 멈춰 있는지예요. */
  lost?: boolean;
}) {
  const notice = problems.length > 0 && (
    <section className="fm-problems">
      <h2>{UI.problems(problems.length)}</h2>
      <ul>
        {problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    </section>
  );
  if (!map) return notice;
  return (
    <Frame view={map} remote={remote} lost={lost}>
      {notice}
    </Frame>
  );
}

const TITLES: Record<string, string> = {
  [ROUTES.map]: UI.pages.map,
  [ROUTES.ideas]: UI.pages.ideas,
  [ROUTES.requests]: UI.pages.requests,
  [ROUTES.queue]: UI.pages.queue,
  [ROUTES.settings]: UI.pages.settings,
};

function Frame({
  view,
  remote,
  lost,
  children,
}: {
  view: MapView;
  remote?: Remote;
  lost?: boolean;
  children: ReactNode;
}) {
  const address = useRoute();
  const talking = chatIn(address);
  const building = buildIn(address);
  const idea = ideaIn(address);
  const route = talking?.page ?? (building ? ROUTES.requests : idea ? ROUTES.ideas : address);
  const product = view.products.find((item) => ROUTES.product(item.id) === route);
  return (
    <div className="shell">
      <Sidebar view={view} route={route} product={product?.id} />
      <main className="shell-main">
        <header className="shell-head">
          <h1>{product?.label ?? TITLES[route] ?? UI.pages.features}</h1>
          <span className="shell-note">{product?.problem}</span>
          {lost && <Working>{UI.disconnected}</Working>}
          <span className="fm-run">{view.ranAt === undefined ? UI.noRun : UI.ranAt(ranAt(view.ranAt))}</span>
          <NotifyButton />
          <ThemeButton />
        </header>
        <div key={route} className="shell-body">
          {children}
          {route === ROUTES.map ? (
            <MapPage view={view} remote={remote} />
          ) : route === ROUTES.ideas ? (
            <IdeasPage opened={idea} />
          ) : route === ROUTES.requests ? (
            <RequestsPage talking={talking?.request} building={building} />
          ) : route === ROUTES.queue ? (
            <QueuePage talking={talking?.request} />
          ) : route === ROUTES.settings ? (
            <SettingsPage />
          ) : (
            <FeaturesPage view={view} product={product?.id} />
          )}
        </div>
      </main>
    </div>
  );
}

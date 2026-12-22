import type { FlagState, MapView, Remote } from '@/entities/map';
import { UI } from '@/shared/config/ui';
import { ListSection } from '@/shared/ui/panel';

const BADGE: Record<FlagState, string> = {
  on: 's-pass',
  off: 's-none',
  partial: 's-unknown',
  missing: 's-fail',
  unknown: 's-none',
};

type Signal = MapView['flags'][number];

function Places({ signal }: { signal: Signal }) {
  return (
    <span className="panel-muted">{signal.uses.map((use) => `${use.file}:${use.line}`).join(', ')}</span>
  );
}

function Notes({ notes = [] }: { notes?: string[] }) {
  return notes.map((note) => (
    <p key={note} className="panel-muted">
      {note}
    </p>
  ));
}

/** 기능 안에서 쓰는 플래그와 이벤트를 코드의 자리, 원격의 값과 함께 적어요. */
export function FeatureSignals({
  feature,
  view,
  remote = {},
}: {
  feature: string;
  view: MapView;
  remote?: Remote;
}) {
  const here = (signals: Signal[]) => signals.filter((signal) => signal.features.includes(feature));
  const state = (key: string): FlagState =>
    remote.flags?.flags.find((flag) => flag.key === key)?.state ?? 'unknown';
  const flags = here(view.flags);
  const events = here(view.events);
  return (
    <>
      <ListSection
        title={UI.remoteFlags}
        items={flags.map((flag) => (
          <li key={flag.key}>
            <span className={`chip ${BADGE[state(flag.key)]}`}>{UI.flagStates[state(flag.key)]}</span>
            <code>{flag.key}</code> <Places signal={flag} />
          </li>
        ))}
      />
      <ListSection
        title={UI.events}
        items={events.map((event) => (
          <li key={event.key}>
            <code>{event.key}</code>{' '}
            {remote.metrics?.events
              .find((reading) => reading.key === event.key)
              ?.metrics.map((metric) => `${metric.label} ${metric.value}`)
              .join(' · ')}{' '}
            <Places signal={event} />
          </li>
        ))}
      />
      {flags.length > 0 && <Notes notes={remote.flags?.notes} />}
      {events.length > 0 && <Notes notes={remote.metrics?.notes} />}
    </>
  );
}

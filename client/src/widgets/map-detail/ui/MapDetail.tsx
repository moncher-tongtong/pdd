import { X } from 'lucide-react';
import { Flags, targetOf } from '@/entities/map';
import type { MapView, Remote } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { UI } from '@/shared/config/ui';
import { IconButton } from '@/shared/ui/IconButton';
import { Head, Section } from '@/shared/ui/panel';
import { BondDetail } from './BondDetail';
import { PlacePlans } from './PlacePlans';
import { FeatureDetail, OutsideDetail } from './NodeDetail';

/** 맵에서 고른 것의 정의를 맵 옆에 보여 주는 자리예요. 고른 것이 없으면 숨어요. */
export function MapDetail({ view, remote }: { view: MapView; remote?: Remote }) {
  const { picked, pick } = useSelection(view);
  return (
    <aside className="panel" id="fm-panel" aria-live="polite" hidden={!picked}>
      {picked && (
        <>
          <div className="panel-close">
            <IconButton icon={X} label={UI.close} onClick={() => pick(null)} />
          </div>
          <Detail token={picked} view={view} remote={remote} />
        </>
      )}
    </aside>
  );
}

function Detail({ token, view, remote }: { token: string; view: MapView; remote?: Remote }) {
  const target = targetOf(token, view);
  switch (target.kind) {
    case 'line':
      return (
        <>
          <Head kicker={UI.sorts.line}>{target.line.label}</Head>
          <Section title={UI.goal}>{target.line.goal}</Section>
          <PlacePlans key={token} kind="line" id={target.line.id} />
        </>
      );
    case 'product':
      return (
        <>
          <Head kicker={UI.sorts.product}>{target.product.label}</Head>
          <div className="panel-chips">
            <Flags flags={target.product.flags} />
          </div>
          <Section title={UI.problem}>{target.product.problem}</Section>
          <PlacePlans key={token} kind="product" id={target.product.id} />
        </>
      );
    case 'feature':
      return <FeatureDetail feature={target.feature} view={view} remote={remote} />;
    case 'outside':
      return <OutsideDetail node={target.node} view={view} />;
    case 'bond':
      return <BondDetail bonds={target.bonds} view={view} />;
  }
}

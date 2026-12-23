import { ArrowDownLeft, ArrowUpRight, Lightbulb } from 'lucide-react';
import { Flags, LINKS, lookup, RuleList, StateBadge } from '@/entities/map';
import type { MapView, Remote } from '@/entities/map';
import { UI } from '@/shared/config/ui';
import { Head, ListSection } from '@/shared/ui/panel';
import { FeatureSignals } from './FeatureSignals';
import { PlacePlans } from './PlacePlans';
import { Jump } from './Jump';

export function FeatureDetail({
  feature,
  view,
  remote,
}: {
  feature: MapView['features'][number];
  view: MapView;
  remote?: Remote;
}) {
  const { lines, products, rules } = lookup(view);
  const product = products.get(feature.product)!;
  return (
    <>
      <Head kicker={`${lines.get(product.line)!.label} › ${product.label}`}>{feature.label}</Head>
      <div className="panel-chips">
        <StateBadge state={feature.state} />
        <Flags flags={feature.flags} />
      </div>
      <p>{feature.can}</p>
      <div className="panel-note">
        <Lightbulb size={15} />
        <div>
          <h3>{UI.hypothesis}</h3>
          {feature.hypothesis}
        </div>
      </div>
      <PlacePlans key={feature.id} kind="feature" id={feature.id} />
      <RuleList rules={feature.rules.map((id) => rules.get(id)!)} />
      <Ends id={feature.id} view={view} />
      <FeatureSignals feature={feature.id} view={view} remote={remote} />
    </>
  );
}

export function OutsideDetail({ node, view }: { node: MapView['outside'][number]; view: MapView }) {
  const { rules } = lookup(view);
  return (
    <>
      <Head kicker={UI.sorts.external}>{node.label}</Head>
      <p>{node.summary}</p>
      <RuleList rules={node.rules.map((id) => rules.get(id)!)} />
      <Ends id={node.id} view={view} />
    </>
  );
}

/** 이 노드로 들어오는 결합과 이 노드에서 나가는 결합의 건너편이에요. 건너편이 같으면 한 줄로 모아요. */
function Ends({ id, view }: { id: string; view: MapView }) {
  const ends = (side: 'from' | 'to', other: 'from' | 'to') => {
    const bonds = view.bonds.filter((bond) => bond[side] === id);
    const Arrow = side === 'to' ? ArrowDownLeft : ArrowUpRight;
    return [...new Set(bonds.map((bond) => bond[other]))].map((end) => (
      <li key={end}>
        <Arrow size={15} />
        <Jump id={end} view={view} />
        <span className="panel-side">
          {bonds
            .filter((bond) => bond[other] === end)
            .map((bond) => LINKS[bond.kind].label)
            .join(' · ')}
        </span>
      </li>
    ));
  };
  return (
    <>
      <ListSection title={UI.incoming} items={ends('to', 'from')} />
      <ListSection title={UI.outgoing} items={ends('from', 'to')} />
    </>
  );
}

import { ArrowRight } from 'lucide-react';
import { LINKS, lookup, RuleList } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { UI } from '@/shared/config/ui';
import { Head, ListSection } from '@/shared/ui/panel';
import { Jump } from './Jump';

/** 결합 여럿이 한 선으로 모였으면 차례로 보여 줘요. */
export function BondDetail({ bonds, view }: { bonds: MapView['bonds']; view: MapView }) {
  const { parts, rules } = lookup(view);
  const partName = (id: string): string => {
    const part = parts.get(id)!;
    return part.parent ? `${parts.get(part.parent)!.label} › ${part.label}` : part.label;
  };
  return bonds.map((bond) => (
    <div key={`${bond.kind} ${bond.from} ${bond.to}`} className="panel-bond">
      <Head kicker={LINKS[bond.kind].label}>
        <Jump id={bond.from} view={view} />
        <ArrowRight size={16} />
        <Jump id={bond.to} view={view} />
      </Head>
      <RuleList rules={bond.rules.map((id) => rules.get(id)!)} />
      <ListSection
        title={UI.basis}
        items={bond.basis.map((basis) => (
          <li key={`${basis.from} ${basis.to}`}>
            {partName(basis.from)} → {partName(basis.to)}
          </li>
        ))}
      />
    </div>
  ));
}

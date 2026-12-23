import { Box, ListChecks, ToggleRight } from 'lucide-react';
import { nodeToken, StateIcon } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';

type Group = MapView['roster'][number];

/** 기능을 상태별로 모아 급한 것부터 보여 줘요. 제품을 골랐으면 그 제품의 기능만 보여요. */
export function FeaturesPage({ view, product }: { view: MapView; product?: string }) {
  const { pick } = useSelection(view);
  return view.roster.map(({ state, features }) => {
    const shown = features.filter((feature) => !product || feature.product.id === product);
    if (!shown.length) return null;
    return (
      <section key={state} className={`feat-group s-${state}`} aria-label={UI.states[state]}>
        <h2>
          <StateIcon state={state} size={16} strokeWidth={2} />
          {UI.states[state]}
          <span className="fm-muted">{shown.length}</span>
        </h2>
        {shown.map((feature) => (
          <FeatureRow
            key={feature.id}
            feature={feature}
            state={state}
            withProduct={!product}
            onOpen={() => pick(nodeToken(feature.id))}
          />
        ))}
      </section>
    );
  });
}

/** 누르면 맵에서 그 기능을 골라 보여 줘요. */
function FeatureRow({
  feature,
  state,
  withProduct,
  onOpen,
}: {
  feature: Group['features'][number];
  state: Group['state'];
  withProduct: boolean;
  onOpen: () => void;
}) {
  return (
    <a className="feat-row" href={ROUTES.map} onClick={onOpen}>
      <StateIcon state={state} size={16} strokeWidth={2} />
      <strong>{feature.label}</strong>
      <span className="feat-text">{feature.text}</span>
      {feature.flags.length > 0 && (
        <span className="chip" title={feature.flags.join(', ')}>
          <ToggleRight size={13} />
          {UI.flag}
        </span>
      )}
      {feature.ruleCount > 0 && (
        <span className="chip">
          <ListChecks size={13} />
          {UI.ruleCount(feature.ruleCount)}
        </span>
      )}
      {withProduct && (
        <span className="chip">
          <Box size={13} />
          {feature.product.label}
        </span>
      )}
    </a>
  );
}

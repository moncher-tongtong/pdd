import { Box, ListChecks, ToggleRight } from 'lucide-react';
import { lookup, nodeToken, State, StateIcon } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';

type Feature = MapView['features'][number];

/** 기능을 상태별로 모아 급한 것부터 보여 줘요. 제품을 골랐으면 그 제품의 기능만 보여요. */
export function FeaturesPage({ view, product }: { view: MapView; product?: string }) {
  const features = view.features.filter((feature) => !product || feature.product === product);
  return Object.values(State).map((state) => {
    const group = features.filter((feature) => feature.state === state);
    if (!group.length) return null;
    return (
      <section key={state} className={`feat-group s-${state}`} aria-label={UI.states[state]}>
        <h2>
          <StateIcon state={state} size={16} strokeWidth={2} />
          {UI.states[state]}
          <span className="fm-muted">{group.length}</span>
        </h2>
        {group.map((feature) => (
          <FeatureRow key={feature.id} feature={feature} view={view} withProduct={!product} />
        ))}
      </section>
    );
  });
}

/** 누르면 맵에서 그 기능을 골라 보여 줘요. 실패했으면 할 수 있는 일 대신 깨진 규칙을 적어요. */
function FeatureRow({
  feature,
  view,
  withProduct,
}: {
  feature: Feature;
  view: MapView;
  withProduct: boolean;
}) {
  const { pick } = useSelection(view);
  const found = lookup(view);
  const broken = feature.rules.map((id) => found.rules.get(id)!).find((rule) => rule.state === 'fail');
  return (
    <a className="feat-row" href={ROUTES.map} onClick={() => pick(nodeToken(feature.id))}>
      <StateIcon state={feature.state} size={16} strokeWidth={2} />
      <strong>{feature.label}</strong>
      <span className="feat-text">{broken?.text ?? feature.can}</span>
      {feature.flags.length > 0 && (
        <span className="chip" title={feature.flags.join(', ')}>
          <ToggleRight size={13} />
          {UI.flag}
        </span>
      )}
      {feature.rules.length > 0 && (
        <span className="chip">
          <ListChecks size={13} />
          {UI.ruleCount(feature.rules.length)}
        </span>
      )}
      {withProduct && (
        <span className="chip">
          <Box size={13} />
          {found.products.get(feature.product)!.label}
        </span>
      )}
    </a>
  );
}

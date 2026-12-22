import type { ProductMap } from '../product-map/interfaces/product-map-response.interface.js';
import type { ChangeKind, MapChange } from './entities/feature-request.entity.js';

/** 테스트 결과에 따라 바뀌는 상태는 제품이 바뀐 것이 아니라서 견주지 않아요. */
const contents = (map: ProductMap): Record<ChangeKind, { id: string; label: string; shape: string }[]> => {
  const entry = <T extends { id: string }>(item: T, label: string) => ({
    id: item.id,
    label,
    shape: JSON.stringify({ ...item, state: undefined }),
  });
  return {
    feature: map.features.map((feature) => entry(feature, feature.label)),
    part: map.parts.map((part) => entry(part, part.label)),
    rule: map.rules.map((rule) => entry(rule, rule.text)),
  };
};

export function mapChanges(before: ProductMap, after: ProductMap): MapChange[] {
  const [old, made] = [contents(before), contents(after)];
  return (Object.keys(made) as ChangeKind[]).flatMap((kind) => {
    const known = new Map(old[kind].map((item) => [item.id, item]));
    const kept = new Set(made[kind].map((item) => item.id));
    return [
      ...made[kind]
        .filter((item) => known.get(item.id)?.shape !== item.shape)
        .map(({ id, label }): MapChange => ({ kind, sign: known.has(id) ? 'changed' : 'added', label })),
      ...old[kind]
        .filter((item) => !kept.has(item.id))
        .map(({ label }): MapChange => ({ kind, sign: 'removed', label })),
    ];
  });
}

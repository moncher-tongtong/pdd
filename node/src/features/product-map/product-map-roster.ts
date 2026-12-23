import { STATES } from './constants/product-map.constant.js';
import type { ProductMapContent, RosterGroup } from './interfaces/product-map-response.interface.js';

/** 기능을 상태별로 모아 급한 것부터 적어요. */
export function roster({ features, products, rules }: ProductMapContent): RosterGroup[] {
  const labels = new Map(products.map(({ id, label }) => [id, label]));
  const failed = new Map(rules.filter(({ state }) => state === 'fail').map(({ id, text }) => [id, text]));
  return STATES.map((state) => ({
    state,
    features: features
      .filter((feature) => feature.state === state)
      .map(({ id, label, can, product, flags, rules: owed }) => ({
        id,
        label,
        text: owed.map((rule) => failed.get(rule)).find(Boolean) ?? can,
        product: { id: product, label: labels.get(product)! },
        flags,
        ruleCount: owed.length,
      })),
  })).filter((group) => group.features.length);
}

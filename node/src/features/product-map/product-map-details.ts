import type { Signal } from '../code-structure/entities/code-structure.entity.js';
import type { Decision } from '../product-definition/entities/product-definition.entity.js';
import type {
  BondEnd,
  Connections,
  MapDetails,
  ProductMapContent,
  RuleView,
} from './interfaces/product-map-response.interface.js';
import { treeShape } from './product-map-tree.js';

/** 맵에서 고른 것마다 규칙과 결정, 이어진 것의 이름을 이어 놓아요. */
export function details(
  content: ProductMapContent,
  { decisions, flags, events }: { decisions: Decision[]; flags: Signal[]; events: Signal[] },
): MapDetails {
  const rules = new Map(content.rules.map(({ id, text, state }) => [id, { id, text, state }]));
  const ruled = (ids: string[]): RuleView[] => ids.map((id) => rules.get(id)!);

  const lines = new Map(content.lines.map(({ id, label, goal }) => [id, { label, goal }]));
  const products = content.products.map(({ id, line, label, problem, flags: switches }) => ({
    id,
    line: lines.get(line)!,
    label,
    problem,
    flags: switches,
  }));
  const productLabels = new Map(products.map(({ id, line, label }) => [id, `${line.label} › ${label}`]));

  const labels = new Map([...content.features, ...content.outside].map(({ id, label }) => [id, label]));
  const end = (id: string): BondEnd => ({ id, label: labels.get(id)! });
  const connections = (id: string): Connections => ({
    incoming: content.bonds.filter(({ to }) => to === id).map(({ from, kind }) => ({ ...end(from), kind })),
    outgoing: content.bonds.filter(({ from }) => from === id).map(({ to, kind }) => ({ ...end(to), kind })),
  });

  const parts = new Map(content.parts.map((part) => [part.id, part]));
  const named = (id: string): string => {
    const { label, parent } = parts.get(id)!;
    return parent ? `${parts.get(parent)!.label} › ${label}` : label;
  };

  return {
    products,
    features: content.features.map((feature) => {
      const { product, ...rest } = feature;
      const members = content.parts.filter(({ area }) => area === feature.id);
      const switched = members.flatMap((part) => part.flags ?? []);
      const sent = members.flatMap((part) => part.events ?? []);
      return {
        ...rest,
        productLabel: productLabels.get(product)!,
        rules: ruled(feature.rules),
        ...connections(feature.id),
        usedFlags: flags.filter(({ name }) => switched.includes(name)),
        events: events.filter(({ name }) => sent.includes(name)),
        parts: members.map(({ id, kind, label, summary, details: lines, flags: switches }) => ({
          id,
          kind,
          label,
          summary,
          details: lines,
          flags: switches,
          rules: ruled(content.rules.filter(({ targets }) => targets.includes(id)).map((rule) => rule.id)),
          decisions: decisions
            .filter(({ targets }) => targets.includes(id))
            .map((decision) => ({ id: decision.id, label: decision.label })),
        })),
        tree: treeShape(feature, content),
      };
    }),
    outside: content.outside.map((node) => ({
      ...node,
      rules: ruled(node.rules),
      ...connections(node.id),
    })),
    bonds: content.bonds.map(({ from, to, kind, basis, rules: kept }) => ({
      from: end(from),
      to: end(to),
      kind,
      basis: basis.map((link) => ({
        id: `${link.from} ${link.to} ${link.label}`,
        from: named(link.from),
        to: named(link.to),
      })),
      rules: ruled(kept),
    })),
  };
}

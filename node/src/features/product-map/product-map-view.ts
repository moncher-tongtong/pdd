import type { CodeStructure, Signal } from '../code-structure/entities/code-structure.entity.js';
import type {
  ProductMapResponse,
  ProductMap,
  ProductMapContent,
  SignalView,
} from './interfaces/product-map-response.interface.js';
import type { Model } from './entities/product-map-model.entity.js';
import {
  abstract,
  owed,
  ownSwitches,
  ruleState,
  testErrors,
  withdrawProblems,
  worst,
} from './product-map-abstract.js';
import type { FeatureMap } from './entities/feature-map.entity.js';
import { merge } from './product-map-merge.js';
import { roster } from './product-map-roster.js';
import { mapShape, opened } from './product-map-shape.js';
import { treeShape } from './product-map-tree.js';
import { validate } from './product-map-validate.js';

/** 스캐너가 읽은 구조에 제품 정의를 입혀 맵과 문제 목록을 만들어요. `screenRules`는 사람이 화면으로 확인하는 규칙의 id예요. */
export function chart(
  definition: unknown,
  structure: CodeStructure,
  screenRules: string[] = [],
): ProductMapResponse {
  const { model, problems } = merge(definition, structure);
  if (!model) return { problems };
  const checked = validate(model);
  if (checked.errors.length) return { problems: [...problems, ...checked.errors] };
  const fmap = abstract(model, checked.areas);
  problems.push(
    ...fmap.problems,
    ...withdrawProblems(model, fmap),
    ...testErrors(model, structure.tests),
    ...unusedSignals(structure),
  );
  return { problems, map: mapView(model, fmap, structure, screenRules) };
}

/** 선언만 하고 쓰지 않은 플래그와 이벤트예요. `Flag.이름`처럼 타입을 적어 써야 스캐너가 찾아요. */
function unusedSignals({ flags = [], events = [] }: Pick<CodeStructure, 'flags' | 'events'>): string[] {
  return [
    ...flags
      .filter((flag) => !flag.uses.length)
      .map(({ name }) => `flags (${name}): 코드에서 Flag.${name}로 쓰는 곳이 없어요`),
    ...events
      .filter((event) => !event.uses.length)
      .map(({ name }) => `events (${name}): 코드에서 Event.${name}로 쓰는 곳이 없어요`),
  ];
}

export function mapView(
  model: Model,
  fmap: FeatureMap,
  { results, flags = [], events = [] }: Partial<CodeStructure> = {},
  screenRules: string[] = [],
): ProductMap {
  const features = new Set(model.features.map((feature) => feature.id));
  const placed =
    (pick: (node: Model['nodes'][number]) => string[] | undefined) =>
    (signal: Signal): SignalView => ({
      ...signal,
      features: [
        ...new Set(
          model.nodes
            .filter((node) => pick(node)?.includes(signal.name))
            .map((node) => fmap.areas.get(node.id)!)
            .filter((area) => features.has(area)),
        ),
      ],
    });
  const rules = (model.rules ?? []).map((rule) => ({
    id: rule.id,
    text: rule.text,
    targets: rule.targets,
    state: ruleState(rule, results, screenRules.includes(rule.id)),
  }));
  const states = new Map(rules.map((rule) => [rule.id, rule.state]));
  const stated = model.features.map((feature) => {
    const owes = owed(feature.id, model, fmap);
    return { ...feature, state: worst(owes.map((id) => states.get(id)!)) ?? 'none', rules: owes };
  });
  const content: ProductMapContent = {
    title: model.title,
    ...(results ? { ranAt: results.ranAt } : {}),
    lines: model.lines,
    products: model.products.map((product) => ({
      ...product,
      state:
        worst(stated.filter((feature) => feature.product === product.id).map(({ state }) => state)) ?? 'none',
      flags: fmap.withdraws.get(product.id)!,
    })),
    features: stated.map((feature) => ({
      ...feature,
      flags: ownSwitches(feature, fmap),
      events: [
        ...new Set(
          model.nodes
            .filter((node) => fmap.areas.get(node.id) === feature.id)
            .flatMap((node) => node.events ?? []),
        ),
      ],
    })),
    outside: model.nodes
      .filter((node) => node.kind === 'external')
      .map((node) => ({
        id: node.id,
        label: node.label,
        summary: node.summary,
        rules: fmap.rules.get(node.id) ?? [],
      })),
    parts: model.nodes.map((node) => ({ ...node, area: fmap.areas.get(node.id)! })),
    links: model.links,
    bonds: fmap.bonds.map((bond) => ({
      from: bond.source,
      to: bond.target,
      kind: bond.kind,
      basis: bond.basis,
      rules: bond.rules,
    })),
    rules,
    decisions: model.decisions ?? [],
    flags: flags.map(placed((node) => node.flags)),
    events: events.map(placed((node) => node.events)),
  };
  return {
    ...content,
    features: content.features.map((feature) => ({ ...feature, tree: treeShape(feature, content) })),
    opened: opened(content),
    shapes: {
      line: mapShape(content, 'line'),
      product: mapShape(content, 'product'),
      feature: mapShape(content, 'feature'),
    },
    roster: roster(content),
  };
}

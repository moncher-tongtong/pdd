import type { Feature, Rule } from '../product-definition/entities/product-definition.entity.js';
import type { Results } from '../code-structure/entities/code-structure.entity.js';
import { STATES } from './constants/product-map.constant.js';
import type { Bond, FeatureMap } from './entities/feature-map.entity.js';
import type { BondKind, Model, State } from './entities/product-map-model.entity.js';

export const PLACED = '화면 안에 있어요';

function shared(groups: string[][]): string[] {
  const [first, ...others] = groups;
  return [...new Set(first)].filter((item) => others.every((group) => group.includes(item))).sort();
}

/**
 * 구성요소 사이의 연결에서 맵 노드 사이의 결합, 의존, 핵심을 뽑아요.
 *
 * - 서로 다른 맵 노드에 속한 두 구성요소가 이어지면 두 맵 노드 사이에 결합이 있어요.
 * - 사용자가 넘어가면 흐름이에요. 한 기능의 화면 안에 다른 기능의 요소가 놓인 것도 흐름이에요.
 * - 처리가 만든 것이나 바꾼 상태가 넘어가면 데이터예요.
 * - 진입점에서 흐름을 따라갈 때 A를 빼면 B에 닿지 못하면 B는 A에 의존해요.
 * - 같은 제품의 다른 기능이 모두 의존하는 기능이 그 제품의 핵심이에요.
 * - 기능의 구성요소가 모두 같은 원격 플래그로 꺼지면 그 플래그로 기능을 거둘 수 있어요.
 * - 제품의 기능을 모두 거두는 플래그는 제품을 거두는 플래그예요.
 * - 규칙은 대상이 모두 한 맵 노드에 있으면 그 노드에, 이어진 두 맵 노드에 걸치면 그 결합에 붙어요.
 */
export function abstract(model: Model, areas: Map<string, string>): FeatureMap {
  const nodes = new Map(model.nodes.map((node) => [node.id, node]));
  const features = model.features.map((feature) => feature.id);
  const area = (id: string): string => areas.get(id)!;
  const bonds = new Map<string, Bond>();

  const cross = (from: string, to: string, kind: BondKind, label: string, when?: string): void => {
    const [source, target] = [area(from), area(to)];
    if (source === target) return;
    const key = `${source} ${target} ${kind}`;
    if (!bonds.has(key)) bonds.set(key, { source, target, kind, basis: [], rules: [] });
    bonds.get(key)!.basis.push({ from, to, label, ...(when ? { when } : {}) });
  };

  for (const node of model.nodes) {
    if (node.parent !== undefined) cross(node.parent, node.id, 'flow', PLACED);
  }
  for (const link of model.links) {
    const pushed =
      link.kind === 'trigger' &&
      nodes.get(link.from)!.kind === 'process' &&
      nodes.get(link.to)!.kind !== 'overlay';
    cross(link.from, link.to, link.kind === 'data' || pushed ? 'data' : 'flow', link.label, link.when);
  }

  const flow = new Map<string, Set<string>>();
  for (const bond of bonds.values()) {
    if (bond.kind !== 'flow') continue;
    if (!flow.has(bond.source)) flow.set(bond.source, new Set());
    flow.get(bond.source)!.add(bond.target);
  }
  const starts = model.nodes.filter((node) => node.kind === 'entry').map((node) => area(node.id));

  const reach = (without?: string): Set<string> => {
    const seen = new Set(starts.filter((start) => start !== without));
    const queue = [...seen];
    while (queue.length) {
      for (const next of flow.get(queue.shift()!) ?? []) {
        if (seen.has(next) || next === without) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return seen;
  };

  const everything = reach();
  const depends = new Map(
    features.map((feature) => [
      feature,
      features.filter((other) => other !== feature && everything.has(feature) && !reach(other).has(feature)),
    ]),
  );
  const owner = new Map(model.features.map((feature) => [feature.id, feature.product]));
  const core = new Set(
    features.filter((feature) =>
      features.every(
        (other) =>
          other === feature ||
          owner.get(other) !== owner.get(feature) ||
          depends.get(other)!.includes(feature),
      ),
    ),
  );
  const switches = new Map(
    features.map((feature) => [
      feature,
      shared(model.nodes.filter((node) => area(node.id) === feature).map((node) => node.flags ?? [])),
    ]),
  );
  const withdraws = new Map(
    model.products.map((product) => [
      product.id,
      shared(
        features
          .filter((feature) => owner.get(feature) === product.id)
          .map((feature) => switches.get(feature)!),
      ),
    ]),
  );

  const placed = new Map<string, string[]>();
  const problems: string[] = [];
  for (const rule of model.rules ?? []) {
    const places = [...new Set(rule.targets.map(area))];
    if (places.length === 1) {
      if (!placed.has(places[0])) placed.set(places[0], []);
      placed.get(places[0])!.push(rule.id);
      continue;
    }
    const between = [...bonds.values()].filter(
      (bond) =>
        places.length === new Set([bond.source, bond.target]).size &&
        places.includes(bond.source) &&
        places.includes(bond.target),
    );
    if (!between.length) {
      problems.push(
        `rules (${rule.id}): 규칙은 맵 노드 하나나 서로 연결된 두 맵 노드에만 붙일 수 있어요 (${places.join(', ')})`,
      );
      continue;
    }
    const exact = between.filter((bond) =>
      bond.basis.some((basis) => rule.targets.includes(basis.from) && rule.targets.includes(basis.to)),
    );
    for (const bond of exact.length ? exact : between) bond.rules.push(rule.id);
  }
  return { areas, bonds: [...bonds.values()], depends, core, switches, withdraws, rules: placed, problems };
}

/** 기능이 지켜야 하는 규칙이에요. 바깥은 규칙을 지킬 주인이 없어서 바깥과의 결합에 붙은 규칙도 기능이 맡아요. */
export function owed(key: string, model: Model, fmap: FeatureMap): string[] {
  const outside = new Set(model.nodes.filter((node) => node.kind === 'external').map((node) => node.id));
  const ours = (bond: Bond): string[] =>
    [...new Set([bond.source, bond.target])].filter((end) => !outside.has(end));
  const fromBonds = fmap.bonds.filter((bond) => ours(bond).length === 1 && ours(bond)[0] === key);
  return [...(fmap.rules.get(key) ?? []), ...fromBonds.flatMap((bond) => bond.rules)];
}

/** 제품 전체를 거두는 플래그를 뺀, 이 기능을 거두는 플래그예요. */
export function ownSwitches(feature: Feature, fmap: FeatureMap): string[] {
  const whole = fmap.withdraws.get(feature.product)!;
  return fmap.switches.get(feature.id)!.filter((flag) => !whole.includes(flag));
}

/**
 * 핵심이 아닌 기능은 가설이 틀리면 거둘 수 있게 구성요소가 모두 한 원격 플래그로 꺼져야 해요. 아이콘이나 위젯처럼 앱에
 * 들어오는 곳은 사용자의 기기에 남아서 원격으로 끌 수 없으니, 그것이 있는 기능은 따지지 않아요.
 */
export function withdrawProblems(model: Model, fmap: FeatureMap): string[] {
  const entered = new Set(
    model.nodes.filter(({ kind }) => kind === 'entry').map(({ id }) => fmap.areas.get(id)),
  );
  const problems: string[] = [];
  for (const { id } of model.features) {
    if (fmap.core.has(id) || entered.has(id) || fmap.switches.get(id)!.length) continue;
    const stuck = model.nodes
      .filter((node) => fmap.areas.get(node.id) === id && !node.flags)
      .map((node) => node.id);
    problems.push(
      `features (${id}): 구성요소를 모두 끄는 플래그가 없어서 이 기능을 끌 수 없어요` +
        (stuck.length ? ` (${stuck.join(', ')})` : ''),
    );
  }
  return problems;
}

export function testErrors(model: Model, tests: string[]): string[] {
  return (model.rules ?? []).flatMap((rule) =>
    (rule.tests ?? [])
      .filter((test) => !tests.includes(test))
      .map((test) => `rules (${rule.id}): 코드에서 찾지 못한 테스트예요 (${test})`),
  );
}

/** `onScreen`은 사람이 화면으로 확인하기로 했는지예요. 그래도 테스트가 있으면 테스트를 따라요. */
export function ruleState(rule: Pick<Rule, 'tests'>, results?: Results, onScreen = false): State {
  const tests = rule.tests ?? [];
  if (!tests.length) return onScreen ? 'screen' : 'none';
  const outcomes = new Set(tests.map((test) => results?.outcomes[test]));
  if (outcomes.has('failed')) return 'fail';
  return outcomes.size === 1 && outcomes.has('passed') ? 'pass' : 'unknown';
}

export function worst(states: State[]): State | undefined {
  return states.length ? STATES[Math.min(...states.map((state) => STATES.indexOf(state)))] : undefined;
}

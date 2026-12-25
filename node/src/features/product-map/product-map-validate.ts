import { shapeErrors } from '../../utils/shape.util.js';
import type { LinkKind, NodeKind } from '../code-structure/entities/code-structure.entity.js';
import { PRODUCT_MAP_MODEL_SPECS } from './constants/product-map.constant.js';
import type { Model, Node } from './entities/product-map-model.entity.js';

const PLACES: ReadonlySet<NodeKind> = new Set(['screen', 'overlay']);
const LINK_ENDS: Record<Exclude<LinkKind, 'data'>, [ReadonlySet<NodeKind>, ReadonlySet<NodeKind>]> = {
  navigate: [new Set(['entry', 'screen', 'overlay', 'element']), new Set(['screen', 'overlay', 'external'])],
  trigger: [
    new Set(['entry', 'screen', 'overlay', 'element', 'process']),
    new Set(['process', 'overlay', 'element']),
  ],
};
const MUST_BE_REACHED: ReadonlySet<NodeKind> = new Set(['screen', 'overlay', 'process']);
const MUST_BE_LINKED: ReadonlySet<NodeKind> = new Set(['store', 'external']);

export interface Checked {
  errors: string[];
  /** 구성요소마다 그것이 속한 맵 노드예요. */
  areas: Map<string, string>;
}

/** 구성요소가 속한 맵 노드예요. 바깥 노드는 스스로 맵 노드라서 자기 id를 돌려줘요. */
function nodeArea(node: Node, nodes: Map<string, Node>): string | undefined {
  if (node.kind === 'external') return node.id;
  if (node.feature !== undefined) return node.feature;
  return node.parent === undefined ? undefined : nodes.get(node.parent)!.feature;
}

export function validate(value: unknown): Checked {
  const errors = shapeErrors(value, PRODUCT_MAP_MODEL_SPECS, 'model', '$');
  const none = new Map<string, string>();
  if (errors.length) return { errors, areas: none };
  const model = value as Model;

  const index = <Item extends { id: string | number }>(
    items: Item[],
    name: string,
  ): Map<Item['id'], Item> => {
    const seen = new Map<Item['id'], Item>();
    items.forEach((item, i) => {
      if (seen.has(item.id)) errors.push(`${name}[${i}] (${item.id}): 같은 id가 앞에 있어요`);
      seen.set(item.id, item);
    });
    return seen;
  };

  const lines = index(model.lines, 'lines');
  const products = index(model.products, 'products');
  for (const [id, product] of products) {
    if (!lines.has(product.line))
      errors.push(`products (${id}): lines에 없는 제품군이에요 (${product.line})`);
  }
  const filled = new Set([...products.values()].map((product) => product.line));
  for (const id of lines.keys()) {
    if (!filled.has(id)) errors.push(`lines (${id}): 이 제품군에 넣은 제품이 없어요`);
  }
  const features = index(model.features, 'features');
  const owners = new Set([...features.values()].map((feature) => feature.product));
  for (const [id, feature] of features) {
    if (!products.has(feature.product)) {
      errors.push(`features (${id}): products에 없는 제품이에요 (${feature.product})`);
    }
  }
  for (const id of products.keys()) {
    if (!owners.has(id)) errors.push(`products (${id}): 이 제품에 넣은 기능이 없어요`);
  }
  const nodes = index(model.nodes, 'nodes');
  const { links } = model;

  for (const [id, node] of nodes) {
    const where = `nodes (${id})`;
    if (node.feature !== undefined) {
      if (!features.has(node.feature)) errors.push(`${where}: features에 없는 기능이에요 (${node.feature})`);
      if (node.kind === 'external') {
        errors.push(`${where}: external은 기능에 넣지 않아요. 맵에 외부 서비스 노드로 따로 놓여요`);
      }
    }
    if (node.kind === 'element') {
      const owner = node.parent;
      if (owner === undefined) errors.push(`${where}: element는 parent를 적어야 해요`);
      else if (!nodes.has(owner)) errors.push(`${where}: parent에 적은 노드가 없어요`);
      else if (!PLACES.has(nodes.get(owner)!.kind))
        errors.push(`${where}: parent는 screen이나 overlay여야 해요`);
      else if (!id.startsWith(`${owner}.`) || id.slice(owner.length + 1).includes('.')) {
        errors.push(`${where}: id는 '${owner}.이름' 형식이어야 해요`);
      }
      continue;
    }
    if (node.parent !== undefined) errors.push(`${where}: parent는 element에만 적어요`);
    if (id.includes('.')) errors.push(`${where}: 마침표(.)는 element id에만 써요`);
  }

  const seenLinks = new Map<string, number>();
  links.forEach((link, i) => {
    const where = `links[${i}] (${link.from} → ${link.to})`;
    const start = nodes.get(link.from);
    const end = nodes.get(link.to);
    if (!start || !end) {
      for (const id of [link.from, link.to]) {
        if (!nodes.has(id)) errors.push(`${where}: 없는 노드예요 (${id})`);
      }
      return;
    }
    if (link.from === end.parent || link.to === start.parent) {
      errors.push(`${where}: 화면과 그 요소는 링크로 연결하지 않아요. 요소는 parent로 이미 연결돼 있어요`);
    }
    if (link.kind === 'data') {
      if (!MUST_BE_LINKED.has(start.kind) && !MUST_BE_LINKED.has(end.kind)) {
        errors.push(`${where}: data 링크는 한쪽 끝이 store나 external이어야 해요`);
      }
    } else {
      const [starts, ends] = LINK_ENDS[link.kind];
      if (!starts.has(start.kind)) {
        errors.push(`${where}: ${link.kind} 링크는 이 종류에서 시작하지 않아요 (${start.kind})`);
      }
      if (!ends.has(end.kind))
        errors.push(`${where}: ${link.kind} 링크는 이 종류로 가지 않아요 (${end.kind})`);
    }
    const key = `${link.from} ${link.to} ${link.kind}`;
    const first = seenLinks.get(key);
    if (first === undefined) seenLinks.set(key, i);
    else errors.push(`${where}: 같은 연결이 links[${first}]에도 있어요. label을 합쳐요`);
  });

  if (errors.length) return { errors, areas: none };

  const areas = new Map<string, string>();
  for (const [id, node] of nodes) {
    const area = nodeArea(node, nodes);
    if (area) areas.set(id, area);
  }
  for (const [id, node] of nodes) {
    if (!areas.has(id) && !node.parent)
      errors.push(`nodes (${id}): 어느 기능의 구성요소인지 feature에 적어요`);
  }
  for (const id of features.keys()) {
    if (nodes.get(id)?.kind === 'external') errors.push(`features (${id}): 외부 서비스 노드와 id가 같아요`);
  }
  if (errors.length) return { errors, areas: none };
  const used = new Set(areas.values());
  for (const id of features.keys()) {
    if (!used.has(id)) errors.push(`features (${id}): 이 기능에 넣은 노드가 없어요`);
  }

  const moves = new Map<string, Set<string>>();
  const move = (from: string, to: string): void => {
    if (!moves.has(from)) moves.set(from, new Set());
    moves.get(from)!.add(to);
  };
  for (const link of links) {
    if (link.kind !== 'data') move(link.from, link.to);
  }
  for (const [id, node] of nodes) {
    if (node.parent) move(node.parent, id);
  }
  const reached = new Set([...nodes.values()].filter((node) => node.kind === 'entry').map((node) => node.id));
  const queue = [...reached];
  while (queue.length) {
    for (const next of moves.get(queue.shift()!) ?? []) {
      if (reached.has(next)) continue;
      reached.add(next);
      queue.push(next);
    }
  }
  const touched = new Set(links.flatMap((link) => [link.from, link.to]));
  for (const [id, node] of nodes) {
    const where = `nodes (${id})`;
    if (MUST_BE_REACHED.has(node.kind) && !reached.has(id)) {
      errors.push(`${where}: entry에서 navigate나 trigger 링크로 갈 수 없어요`);
    }
    if (MUST_BE_LINKED.has(node.kind) && !touched.has(id))
      errors.push(`${where}: 이 노드에 연결된 링크가 없어요`);
  }

  for (const rule of index(model.rules ?? [], 'rules').values()) {
    for (const target of rule.targets) {
      if (!nodes.has(target)) errors.push(`rules (${rule.id}): 없는 노드예요 (${target})`);
    }
  }
  for (const decision of index(model.decisions ?? [], 'decisions').values()) {
    for (const target of decision.targets) {
      if (!nodes.has(target)) errors.push(`decisions (${decision.id}): 없는 노드예요 (${target})`);
    }
  }
  return { errors, areas };
}

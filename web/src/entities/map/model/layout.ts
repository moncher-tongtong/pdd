import { UI } from '@/shared/config/ui';
import type { BondKind, Link, LinkKind, MapView, NodeKind, State } from './types';

export const STATE_ORDER: readonly State[] = ['fail', 'unknown', 'none', 'pass'];
export const KIND_ORDER: readonly NodeKind[] = [
  'entry',
  'screen',
  'overlay',
  'element',
  'process',
  'store',
  'external',
];
export const LEVELS = ['line', 'product', 'feature'] as const;
export type Level = (typeof LEVELS)[number];

const ROW = 34;
export const PILL_HEIGHT = 26;
const COLUMN_GAP = 48;
const CARD_GAP_X = 110;
const CARD_GAP_Y = 22;
const FEATURE_HEIGHT = 48;
const OUTSIDE_HEIGHT = 30;
export const GROUP_PAD = 16;
export const GROUP_HEAD = 26;

const f1 = (value: number): string => value.toFixed(1);
const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

export function textWidth(text: string, size: number): number {
  let width = 0;
  for (const char of text) width += size * (char.codePointAt(0)! > 0x2e80 ? 0.98 : 0.58);
  return width;
}

function worst(states: State[]): State | undefined {
  return states.length
    ? STATE_ORDER[Math.min(...states.map((state) => STATE_ORDER.indexOf(state)))]
    : undefined;
}

/** 기능을 열었을 때 보이는 가지 하나예요. 기능과 그 구성요소가 모두 가지예요. */
export interface Branch {
  key: string;
  label: string;
  css: string;
  state?: State;
  children: Branch[];
  x: number;
  y: number;
  width: number;
}

/** 기능에서 그 구성요소로, 화면에서 그 요소로 가지를 쳐요. */
export function partTree(feature: MapView['features'][number], view: MapView): Branch {
  const states = new Map<string, State[]>();
  for (const rule of view.rules) {
    for (const target of rule.targets) states.set(target, [...(states.get(target) ?? []), rule.state]);
  }
  const parts = view.parts
    .filter((part) => part.area === feature.id)
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  const inside = new Set(parts.map((part) => part.id));
  const branch = (part: MapView['parts'][number]): Branch => ({
    key: part.id,
    label: part.label,
    css: `k-${part.kind}`,
    state: worst(states.get(part.id) ?? []),
    children: parts.filter((child) => child.parent === part.id).map(branch),
    x: 0,
    y: 0,
    width: 0,
  });
  const top = parts.filter((part) => part.parent === undefined || !inside.has(part.parent)).map(branch);
  return {
    key: `$feature:${feature.id}`,
    label: feature.label,
    css: 'area',
    children: top,
    x: 0,
    y: 0,
    width: 0,
  };
}

/** 가지를 왼쪽에서 오른쪽으로 펼쳐요. 잎은 한 줄씩 차지하고 부모는 자식들의 가운데에 놓여요. */
export function layOut(root: Branch): [number, number] {
  const columns: number[] = [];
  const measure = (branch: Branch, depth: number): void => {
    branch.width = textWidth(branch.label, 13) + 26 + (branch.state ? 14 : 0);
    columns[depth] = Math.max(columns[depth] ?? 0, branch.width);
    for (const child of branch.children) measure(child, depth + 1);
  };
  let rows = 0;
  const place = (branch: Branch, depth: number): void => {
    branch.x = sum(columns.slice(0, depth)) + COLUMN_GAP * depth;
    for (const child of branch.children) place(child, depth + 1);
    if (branch.children.length) {
      branch.y = (branch.children[0].y + branch.children.at(-1)!.y) / 2;
    } else {
      branch.y = rows * ROW + ROW / 2;
      rows += 1;
    }
  };
  measure(root, 0);
  place(root, 0);
  return [sum(columns) + COLUMN_GAP * (columns.length - 1), rows * ROW];
}

/** 가지를 그릴 자리예요. 화면은 이것을 받아 그리기만 해요. */
export interface TreeShape {
  width: number;
  height: number;
  /** 부모에서 자식으로 가는 선이에요. */
  branches: string[];
  nodes: Branch[];
  links: { from: string; to: string; kind: LinkKind; path: string }[];
}

export function treeShape(root: Branch, links: Link[]): TreeShape {
  const [width, height] = layOut(root);
  const positions = new Map<string, Branch>();
  const branches: string[] = [];
  const walk = (branch: Branch): void => {
    positions.set(branch.key, branch);
    for (const child of branch.children) {
      const [start, end] = [branch.x + branch.width, child.x];
      const middle = (start + end) / 2;
      branches.push(
        `M${f1(start)},${f1(branch.y)} C${f1(middle)},${f1(branch.y)} ` +
          `${f1(middle)},${f1(child.y)} ${f1(end)},${f1(child.y)}`,
      );
      walk(child);
    }
  };
  walk(root);

  const paths = links.map((link) => {
    const [source, target] = [positions.get(link.from)!, positions.get(link.to)!];
    let start: number;
    let end: number;
    let curve: string;
    if (source.x === target.x) {
      [start, end] = [source.x + source.width, target.x + target.width];
      const reach = Math.max(start, end) + 24 + Math.abs(target.y - source.y) / 4;
      curve = `C${f1(reach)},${f1(source.y)} ${f1(reach)},${f1(target.y)}`;
    } else {
      const forward = source.x < target.x;
      start = forward ? source.x + source.width : source.x;
      end = forward ? target.x : target.x + target.width;
      const bend = Math.max(Math.abs(end - start) / 2, 40) * (forward ? 1 : -1);
      curve = `C${f1(start + bend)},${f1(source.y)} ${f1(end - bend)},${f1(target.y)}`;
    }
    const path = `M${f1(start)},${f1(source.y)} ${curve} ${f1(end)},${f1(target.y)}`;
    return { from: link.from, to: link.to, kind: link.kind, path };
  });
  return { width: width + 80, height, branches, nodes: [...positions.values()], links: paths };
}

/** 맵에 놓이는 것 하나예요. 기능, 바깥, 접힌 묶음은 노드이고 펼친 묶음은 children을 감싸는 상자예요. */
export interface Card {
  key: string;
  label: string;
  css: string;
  width: number;
  height: number;
  note: string;
  state?: State;
  switch: boolean;
  children: Card[];
  x: number;
  y: number;
}

type Edge = [source: string, target: string, lift: number];

/**
 * 진입점이 있는 카드를 왼쪽에 두고 결합을 따라 오른쪽으로 한 칸씩 놓아요.
 *
 * edges는 출발 카드, 도착 카드, 출발 카드 안에서 결합이 나가는 높이예요.
 * 한 칸 안에서는 결합이 엇갈리지 않게 들어오는 결합이 위에서 오는 카드를 위에 놓아요.
 * 바깥은 우리가 만든 것과 섞이지 않게 오른쪽 칸에 놓아요.
 */
function placeCards(cards: Card[], edges: Edge[], starts: Set<string>): [number, number] {
  const depth = new Map(cards.filter((card) => starts.has(card.key)).map((card) => [card.key, 0]));
  const queue = [...depth.keys()];
  while (queue.length) {
    const key = queue.shift()!;
    for (const [source, target] of edges) {
      if (source !== key || depth.has(target)) continue;
      depth.set(target, depth.get(key)! + 1);
      queue.push(target);
    }
  }
  const level = (card: Card): number => depth.get(card.key) ?? 0;
  const edge = Math.max(...cards.filter((card) => card.css !== 'outside').map(level));
  const columns = new Map<number, Card[]>();
  for (const card of cards) {
    const column = card.css === 'outside' ? Math.max(level(card), edge + 1) : level(card);
    columns.set(column, [...(columns.get(column) ?? []), card]);
  }
  const heightOf = (column: Card[]): number =>
    sum(column.map((card) => card.height)) + CARD_GAP_Y * (column.length - 1);
  const total = Math.max(...[...columns.values()].map(heightOf));
  let x = 0;
  const tops = new Map<string, number>();
  for (const key of [...columns.keys()].sort((a, b) => a - b)) {
    const column = columns.get(key)!;
    const pull = (card: Card): number => {
      const sources = edges
        .filter(([source, target]) => target === card.key && tops.has(source))
        .map(([source, , lift]) => tops.get(source)! + lift);
      return sources.length ? sum(sources) / sources.length : 0;
    };
    const pulls = new Map(column.map((card) => [card, pull(card)]));
    let y = (total - heightOf(column)) / 2;
    for (const card of [...column].sort((a, b) => pulls.get(a)! - pulls.get(b)!)) {
      [card.x, card.y] = [x, y];
      y += card.height + CARD_GAP_Y;
    }
    for (const card of column) tops.set(card.key, card.y);
    x += Math.max(...column.map((card) => card.width)) + CARD_GAP_X;
  }
  return [x - CARD_GAP_X, total];
}

/**
 * 안쪽부터 놓아요. 펼친 묶음은 안에 든 것을 먼저 놓아 크기를 정한 뒤 형제와 함께 놓여요.
 *
 * bonds와 starts는 맵에 보이는 노드의 key로 적어요. 묶음 사이의 결합은 그 안의 노드 사이 결합에서 나와요.
 */
export function lay(cards: Card[], bonds: [string, string][], starts: Set<string>): [number, number] {
  const inner = new Map<string, [owner: string, middle: number]>();
  const walk = (card: Card, owner: string, top: number): void => {
    if (!card.children.length) inner.set(card.key, [owner, top + card.height / 2]);
    for (const child of card.children) walk(child, owner, top + GROUP_HEAD + GROUP_PAD + child.y);
  };
  for (const card of cards) {
    if (card.children.length) {
      const [width, height] = lay(card.children, bonds, starts);
      card.width = Math.max(width, textWidth(card.label, 14) + (card.switch ? 25 : 0)) + GROUP_PAD * 2;
      card.height = height + GROUP_HEAD + GROUP_PAD * 2;
    }
    walk(card, card.key, 0);
  }
  const edges = bonds.flatMap(([source, target]): Edge[] => {
    const [from, to] = [inner.get(source), inner.get(target)];
    return from && to && from[0] !== to[0] ? [[from[0], to[0], from[1]]] : [];
  });
  const owners = [...starts].flatMap((key) => (inner.has(key) ? [inner.get(key)![0]] : []));
  return placeCards(cards, edges, new Set(owners));
}

/** 묶음 안에서 잰 자리를 맵 전체의 자리로 바꾸고 카드를 그것을 감싼 묶음과 함께 바깥 것부터 돌려줘요. */
export function settle(cards: Card[], left = 0, top = 0, above: string[] = []): [Card, string[]][] {
  return cards.flatMap((card) => {
    [card.x, card.y] = [card.x + left, card.y + top];
    const inside = settle(card.children, card.x + GROUP_PAD, card.y + GROUP_HEAD + GROUP_PAD, [
      ...above,
      card.key,
    ]);
    return [[card, above] as [Card, string[]], ...inside];
  });
}

type FeatureView = MapView['features'][number];

/**
 * 서비스 전체를 LEVELS[depth]까지 펼친 카드와, 기능과 바깥이 그 깊이에서 어느 노드로 보이는지를 돌려줘요.
 *
 * 제품군은 제품을, 제품은 기능을 감싸요. 펼치지 않은 묶음은 안에 든 기능을 대신하는 노드 하나예요.
 */
export function mapTree(view: MapView, depth: number): { cards: Card[]; seen: Map<string, string> } {
  const seen = new Map(view.outside.map((node) => [node.id, node.id]));
  const card = (fields: Pick<Card, 'key' | 'label' | 'css' | 'width' | 'height'> & Partial<Card>): Card => ({
    note: '',
    switch: false,
    children: [],
    x: 0,
    y: 0,
    ...fields,
  });
  const sized = (
    key: string,
    label: string,
    css: string,
    parts: string[],
    members: FeatureView[],
    on: boolean,
  ) => {
    const note = [...parts, UI.verify].join(' · ');
    const width = Math.max(textWidth(label, 14), textWidth(note, 11.5) + 14) + 28 + (on ? 22 : 0);
    const state = worst(members.map((feature) => feature.state));
    return card({ key, label, css, width, height: FEATURE_HEIGHT, note, state, switch: on });
  };
  const featureCard = (feature: FeatureView): Card => {
    seen.set(feature.id, feature.id);
    return sized(feature.id, feature.label, 'feature', [], [feature], feature.flags.length > 0);
  };
  const group = (
    kind: string,
    item: { id: string; label: string },
    members: FeatureView[],
    note: string,
    on: boolean,
    children: Card[],
  ): Card => {
    const key = `${kind}:${item.id}`;
    if (children.length) {
      return card({ key, label: item.label, css: `box ${kind}`, width: 0, height: 0, switch: on, children });
    }
    for (const feature of members) seen.set(feature.id, key);
    return sized(key, item.label, `group ${kind}`, [note], members, on);
  };

  const cards = view.lines.map((line) => {
    const products = view.products.filter((product) => product.line === line.id);
    const inside: Card[] = [];
    const everything: FeatureView[] = [];
    for (const product of products) {
      const members = view.features.filter((feature) => feature.product === product.id);
      everything.push(...members);
      if (depth < LEVELS.indexOf('product')) continue;
      const children = depth >= LEVELS.indexOf('feature') ? members.map(featureCard) : [];
      const note = UI.featureCount(members.length);
      inside.push(group('product', product, members, note, product.flags.length > 0, children));
    }
    return group('line', line, everything, UI.productCount(products.length), false, inside);
  });
  for (const node of view.outside) {
    const width = textWidth(node.label, 13) + 26;
    cards.push(card({ key: node.id, label: node.label, css: 'outside', width, height: OUTSIDE_HEIGHT }));
  }
  return { cards, seen };
}

/** 서비스 전체를 한 장으로 그려요. 묶음 사이의 결합은 그 안에 든 기능 사이의 결합을 모은 거예요. */
/** 맵에서 고른 것을 가리키는 이름이에요. 노드와 상자는 key로, 결합은 모인 결합의 번호로 불러요. */
export const nodeToken = (key: string): string => `node:${key}`;
export const keyOf = (token: string | null): string | null =>
  token?.startsWith('node:') ? token.slice(5) : null;

export interface BondLine {
  token: string;
  /** 이 선으로 모인 `view.bonds`의 번호예요. */
  indices: number[];
  from: string;
  to: string;
  kind: BondKind;
  path: string;
  /** 결합에 규칙이 걸려 있으면 선 가운데에 찍는 점이에요. */
  dot?: { x: number; y: number; state: State };
}

/** 한 깊이의 맵을 그릴 자리예요. 화면은 이것을 받아 그리기만 해요. */
export interface MapShape {
  width: number;
  height: number;
  boxes: Card[];
  bonds: BondLine[];
  /** above는 노드를 감싼 상자를 바깥 것부터 적은 거예요. */
  nodes: { card: Card; above: string[] }[];
}

/** 서비스 전체를 한 장으로 놓아요. 묶음 사이의 결합은 그 안에 든 기능 사이의 결합을 모은 거예요. */
export function mapShape(view: MapView, level: Level): MapShape {
  const { cards, seen } = mapTree(view, LEVELS.indexOf(level));
  const states = new Map(view.rules.map((rule) => [rule.id, rule.state]));
  const drawn: { start: string; end: string; kind: BondKind; indices: number[] }[] = [];
  view.bonds.forEach((bond, index) => {
    const [start, end] = [seen.get(bond.from)!, seen.get(bond.to)!];
    if (start === end) return;
    const same = drawn.find((line) => line.start === start && line.end === end && line.kind === bond.kind);
    if (same) same.indices.push(index);
    else drawn.push({ start, end, kind: bond.kind, indices: [index] });
  });
  const starts = new Set(
    view.parts.filter((part) => part.kind === 'entry').map((part) => seen.get(part.area)!),
  );
  const [width, height] = lay(
    cards,
    drawn.map((line) => [line.start, line.end]),
    starts,
  );
  const placed = settle(cards);
  const at = new Map(placed.map(([card]) => [card.key, card]));

  const bonds = drawn.map((line): BondLine => {
    const [source, target] = [at.get(line.start)!, at.get(line.end)!];
    const twin = drawn.some(
      (other) =>
        other !== line && [line.start, line.end].every((key) => [other.start, other.end].includes(key)),
    );
    const shift = twin ? (line.kind === 'flow' ? -7 : 7) : 0;
    const [y1, y2] = [source.y + source.height / 2 + shift, target.y + target.height / 2 + shift];
    let x1: number;
    let x2: number;
    let c1: number;
    let c2: number;
    if (source.x === target.x) {
      [x1, x2] = [source.x + source.width, target.x + target.width];
      c1 = c2 = Math.max(x1, x2) + 44;
    } else {
      const forward = source.x < target.x;
      x1 = forward ? source.x + source.width : source.x;
      x2 = forward ? target.x : target.x + target.width;
      [c1, c2] = [x1 + (x2 - x1) / 2, x2 - (x2 - x1) / 2];
    }
    const ruleIds = line.indices.flatMap((index) => view.bonds[index].rules);
    const state = worst(ruleIds.map((id) => states.get(id)!));
    return {
      token: `bond:${line.indices.join(',')}`,
      indices: line.indices,
      from: line.start,
      to: line.end,
      kind: line.kind,
      path: `M${f1(x1)},${f1(y1)} C${f1(c1)},${f1(y1)} ${f1(c2)},${f1(y2)} ${f1(x2)},${f1(y2)}`,
      ...(state ? { dot: { x: (x1 + 3 * c1 + 3 * c2 + x2) / 8, y: (y1 + y2) / 2, state } } : {}),
    };
  });
  return {
    width: width + 64,
    height: height + 16,
    boxes: placed.filter(([card]) => card.children.length).map(([card]) => card),
    bonds,
    nodes: placed.filter(([card]) => !card.children.length).map(([card, above]) => ({ card, above })),
  };
}

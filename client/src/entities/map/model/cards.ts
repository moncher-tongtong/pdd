import { UI } from '@/shared/config/ui';
import { textWidth } from './measure';
import { LEVELS, NODE } from './spec';
import type { NodeSort } from './spec';
import { worst } from './state';
import type { MapView, State } from './types';

const CARD_GAP_X = 72;
const CARD_GAP_Y = 36;
export const GROUP_PAD = 24;
export const GROUP_HEAD = 26;

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

/** 맵에 놓이는 것 하나예요. 기능, 바깥, 접힌 묶음은 노드이고 펼친 묶음은 children을 감싸는 상자예요. */
export interface Card {
  key: string;
  label: string;
  sort: NodeSort;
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
  const edge = Math.max(...cards.filter((card) => card.sort !== 'external').map(level));
  const columns = new Map<number, Card[]>();
  for (const card of cards) {
    const column = card.sort === 'external' ? Math.max(level(card), edge + 1) : level(card);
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
    let y = Math.round((total - heightOf(column)) / 2);
    for (const card of [...column].sort((a, b) => pulls.get(a)! - pulls.get(b)!)) {
      [card.x, card.y] = [x, y];
      y += card.height + CARD_GAP_Y;
    }
    for (const card of column) tops.set(card.key, card.y);
    x += Math.max(...column.map((card) => card.width)) + CARD_GAP_X;
  }
  return [x - CARD_GAP_X, total];
}

/** 펼친 묶음의 머리에 적는 종류와 이름의 너비예요. */
export const headWidth = (card: Card): number =>
  Math.ceil(textWidth(card.sort, 11.5) + 8 + textWidth(card.label, 14)) + (card.switch ? 25 : 0);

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
      card.width = Math.max(width, headWidth(card)) + GROUP_PAD * 2;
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
  const card = (fields: Pick<Card, 'key' | 'label' | 'sort'> & Partial<Card>): Card => ({
    width: NODE.width,
    height: NODE.height,
    note: '',
    switch: false,
    children: [],
    x: 0,
    y: 0,
    ...fields,
  });
  const featureCard = (feature: FeatureView): Card => {
    seen.set(feature.id, feature.id);
    const { id: key, label, state, flags } = feature;
    return card({ key, label, sort: 'feature', state, switch: flags.length > 0 });
  };
  const group = (
    sort: 'line' | 'product',
    item: { id: string; label: string },
    members: FeatureView[],
    note: string,
    on: boolean,
    children: Card[],
  ): Card => {
    const [key, label] = [`${sort}:${item.id}`, item.label];
    if (children.length) return card({ key, label, sort, switch: on, children });
    for (const feature of members) seen.set(feature.id, key);
    const state = worst(members.map((feature) => feature.state));
    return card({ key, label, sort, note, state, switch: on });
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
    cards.push(card({ key: node.id, label: node.label, sort: 'external' }));
  }
  return { cards, seen };
}

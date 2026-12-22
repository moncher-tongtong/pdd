import { keyOf, LEVELS, mapShape } from './layout';
import type { Level, MapShape } from './layout';
import type { MapView } from './types';

const byId = <Item extends { id: string }>(items: Item[]): Map<string, Item> =>
  new Map(items.map((item) => [item.id, item]));

function read(view: MapView) {
  return {
    /** 맵에 든 것을 id로 찾는 표예요. */
    lines: byId(view.lines),
    products: byId(view.products),
    features: byId(view.features),
    outside: byId(view.outside),
    parts: byId(view.parts),
    rules: byId(view.rules),
    /** 깊이마다 맵을 놓은 자리예요. */
    shapes: Object.fromEntries(LEVELS.map((level) => [level, mapShape(view, level)])) as Record<
      Level,
      MapShape
    >,
  };
}
export type Lookup = ReturnType<typeof read>;

const cache = new WeakMap<MapView, Lookup>();

/** 받은 맵 하나에서 한 번만 계산해요. 화면의 여러 곳이 같은 맵을 물어도 다시 계산하지 않아요. */
export function lookup(view: MapView): Lookup {
  if (!cache.has(view)) cache.set(view, read(view));
  return cache.get(view)!;
}

export type Kind = 'line' | 'product' | 'feature' | 'outside' | 'bond';

export function kindOf(token: string, found: Lookup): Kind {
  const key = keyOf(token);
  if (key === null) return 'bond';
  if (key.startsWith('line:')) return 'line';
  if (key.startsWith('product:')) return 'product';
  return found.features.has(key) ? 'feature' : 'outside';
}

/** 그 깊이의 맵에 보이는 것인지 봐요. */
export const shows = (shape: MapShape, token: string): boolean =>
  shape.bonds.some((bond) => bond.token === token) ||
  [...shape.boxes, ...shape.nodes.map((node) => node.card)].some((card) => card.key === keyOf(token));

/** 처음 펼쳐 보일 깊이예요. 둘 이상으로 갈리는 가장 얕은 깊이를 골라요. */
export function opened(view: MapView): Level {
  const counts = { line: view.lines.length, product: view.products.length, feature: view.features.length };
  return LEVELS.find((level) => counts[level] > 1) ?? 'feature';
}

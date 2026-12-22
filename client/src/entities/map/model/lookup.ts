import { keyOf, mapShape } from './map';
import type { MapShape } from './map';
import { LEVELS } from './spec';
import type { Level } from './spec';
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
type Lookup = ReturnType<typeof read>;

const cache = new WeakMap<MapView, Lookup>();

/** 받은 맵 하나에서 한 번만 계산해요. 화면의 여러 곳이 같은 맵을 물어도 다시 계산하지 않아요. */
export function lookup(view: MapView): Lookup {
  if (!cache.has(view)) cache.set(view, read(view));
  return cache.get(view)!;
}

export type Target =
  | { kind: 'line'; line: MapView['lines'][number] }
  | { kind: 'product'; product: MapView['products'][number] }
  | { kind: 'feature'; feature: MapView['features'][number] }
  | { kind: 'outside'; node: MapView['outside'][number] }
  | { kind: 'bond'; bonds: MapView['bonds'] };

/** 맵에서 고른 이름이 가리키는 것을 찾아요. 맵에 보이는 것의 이름만 받아요. */
export function targetOf(token: string, view: MapView): Target {
  const found = lookup(view);
  const key = keyOf(token);
  if (key === null) {
    return {
      kind: 'bond',
      bonds: token
        .slice('bond:'.length)
        .split(',')
        .map((index) => view.bonds[Number(index)]),
    };
  }
  const feature = found.features.get(key);
  if (feature) return { kind: 'feature', feature };
  const node = found.outside.get(key);
  if (node) return { kind: 'outside', node };
  const [sort, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  return sort === 'line'
    ? { kind: 'line', line: found.lines.get(id)! }
    : { kind: 'product', product: found.products.get(id)! };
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

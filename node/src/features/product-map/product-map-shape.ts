import { LEVELS, PORTS } from './constants/product-map.constant.js';
import type { BondKind, State } from './entities/product-map-model.entity.js';
import type { ProductMapContent } from './interfaces/product-map-response.interface.js';
import type { BondLine, Level, MapShape, Point, Rect } from './interfaces/product-map-shape.interface.js';
import { worst } from './product-map-abstract.js';
import { GROUP_PAD, headWidth, lay, mapTree, settle } from './product-map-cards.js';
import { boundsOf, textWidth } from './product-map-measure.js';
import { route } from './product-map-route.js';

const TAG_HEIGHT = 18;
const TAG_LABELS: Record<BondKind, string> = { flow: '흐름', data: '데이터' };
const tagWidth = (kind: BondKind, state?: State): number =>
  Math.ceil(textWidth(TAG_LABELS[kind], 11.5)) + (state ? 14 : 0) + 8;

const meet = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** 선의 긴 구간부터 보며, 노드나 다른 이름과 겹치지 않는 자리를 찾아요. */
function tagSpot(points: Point[], width: number, taken: Rect[]): Rect | undefined {
  return points
    .slice(1)
    .map((end, index) => ({ start: points[index], end }))
    .map(({ start, end }) => ({
      length: Math.abs(end.x - start.x) + Math.abs(end.y - start.y),
      room: (start.y === end.y ? width : TAG_HEIGHT) + 12,
      spot: {
        x: (start.x + end.x - width) / 2,
        y: (start.y + end.y - TAG_HEIGHT) / 2,
        width,
        height: TAG_HEIGHT,
      },
    }))
    .sort((a, b) => b.length - a.length)
    .find(({ length, room, spot }) => length >= room && !taken.some((rect) => meet(rect, spot)))?.spot;
}

/** 서비스 전체를 한 장으로 놓아요. 묶음 사이의 결합은 그 안에 든 기능 사이의 결합을 모은 거예요. */
export function mapShape(view: ProductMapContent, level: Level): MapShape {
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
  lay(
    cards,
    drawn.map((line) => [line.start, line.end]),
    starts,
  );
  const placed = settle(cards);
  const at = new Map(placed.map(([card]) => [card.key, card]));

  const boxes: MapShape['boxes'] = [];
  const nodes: MapShape['nodes'] = [];
  for (const [{ children, ...card }, above] of placed) {
    if (children.length) {
      const head = { x: card.x + GROUP_PAD, y: card.y + 12, width: headWidth(card), height: 16 };
      boxes.push({ card, head });
    } else {
      nodes.push({ card, above });
    }
  }
  // 선은 묶음의 테두리는 지나도 되지만 노드와 묶음의 이름은 피해요.
  const walls: Rect[] = [...nodes.map(({ card }) => card), ...boxes.map(({ head }) => head)];
  const lines = route(
    drawn.map(({ start, end, kind }) => ({
      from: at.get(start)!,
      to: at.get(end)!,
      kind,
      port: PORTS[kind],
    })),
    walls,
  );
  const taken = [...walls];
  const bonds = drawn.map((line, index): BondLine => {
    const ruleIds = line.indices.flatMap((bond) => view.bonds[bond].rules);
    const state = worst(ruleIds.map((id) => states.get(id)!));
    const tag = tagSpot(lines[index], tagWidth(line.kind, state), taken);
    if (tag) taken.push(tag);
    return {
      indices: line.indices,
      from: line.start,
      to: line.end,
      kind: line.kind,
      points: lines[index],
      state,
      tag,
    };
  });
  return { bounds: boundsOf([...boxes.map(({ card }) => card), ...walls], lines), boxes, bonds, nodes };
}

/** 처음 펼쳐 보일 깊이예요. 둘 이상으로 갈리는 가장 얕은 깊이를 골라요. */
export function opened(view: ProductMapContent): Level {
  const counts = { line: view.lines.length, product: view.products.length, feature: view.features.length };
  return LEVELS.find((level) => counts[level] > 1) ?? 'feature';
}

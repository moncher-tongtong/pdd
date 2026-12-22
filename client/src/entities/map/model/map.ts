import { GROUP_PAD, headWidth, lay, mapTree, settle } from './cards';
import type { Card } from './cards';
import { boundsOf, textWidth } from './measure';
import { route } from './route';
import type { Point, Rect } from './route';
import { LEVELS, LINKS } from './spec';
import type { Level } from './spec';
import { worst } from './state';
import type { BondKind, MapView, State } from './types';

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
  points: Point[];
  /** 결합에 규칙이 걸려 있으면 그 규칙의 상태예요. */
  state?: State;
  /** 선의 이름을 적을 자리의 가운데예요. 적을 틈이 없으면 비워요. */
  tag?: Point;
}

/** 한 깊이의 맵을 그릴 자리예요. 화면은 이것을 받아 그리기만 해요. */
export interface MapShape {
  bounds: Rect;
  boxes: Card[];
  bonds: BondLine[];
  /** above는 노드를 감싼 상자를 바깥 것부터 적은 거예요. */
  nodes: { card: Card; above: string[] }[];
}

const TAG_HEIGHT = 18;
export const tagWidth = (kind: BondKind, state?: State): number =>
  Math.ceil(textWidth(LINKS[kind].label, 11.5)) + (state ? 14 : 0) + 8;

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
  lay(
    cards,
    drawn.map((line) => [line.start, line.end]),
    starts,
  );
  const placed = settle(cards);
  const at = new Map(placed.map(([card]) => [card.key, card]));

  const boxes = placed.filter(([card]) => card.children.length).map(([card]) => card);
  const nodes = placed.filter(([card]) => !card.children.length).map(([card, above]) => ({ card, above }));
  // 선은 묶음의 테두리는 지나도 되지만 노드와 묶음의 이름은 피해요.
  const walls: Rect[] = [
    ...nodes.map(({ card }) => card),
    ...boxes.map((box) => ({
      x: box.x + GROUP_PAD,
      y: box.y + 12,
      width: headWidth(box),
      height: 16,
    })),
  ];
  const lines = route(
    drawn.map(({ start, end, kind }) => ({
      from: at.get(start)!,
      to: at.get(end)!,
      kind,
      port: LINKS[kind].port,
    })),
    walls,
  );
  const taken = [...walls];
  const bonds = drawn.map((line, index): BondLine => {
    const ruleIds = line.indices.flatMap((bond) => view.bonds[bond].rules);
    const state = worst(ruleIds.map((id) => states.get(id)!));
    const spot = tagSpot(lines[index], tagWidth(line.kind, state), taken);
    if (spot) taken.push(spot);
    return {
      token: `bond:${line.indices.join(',')}`,
      indices: line.indices,
      from: line.start,
      to: line.end,
      kind: line.kind,
      points: lines[index],
      state,
      ...(spot && { tag: { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 } }),
    };
  });
  return { bounds: boundsOf([...boxes, ...walls], lines), boxes, bonds, nodes };
}

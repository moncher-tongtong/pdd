import { boundsOf } from './measure';
import { route } from './route';
import type { Point, Rect } from './route';
import { LINKS, NODE } from './spec';
import type { NodeSort } from './spec';
import { worst } from './state';
import type { Link, LinkKind, MapView, NodeKind, State } from './types';

export const KIND_ORDER: readonly NodeKind[] = [
  'entry',
  'screen',
  'overlay',
  'element',
  'process',
  'store',
  'external',
];

const ROW = NODE.height + 16;
const COLUMN_GAP = 72;

/** 기능을 열었을 때 보이는 가지 하나예요. 기능과 그 구성요소가 모두 가지예요. */
export interface Branch {
  key: string;
  label: string;
  sort: NodeSort;
  state?: State;
  children: Branch[];
  x: number;
  y: number;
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
    sort: part.kind,
    state: worst(states.get(part.id) ?? []),
    children: parts.filter((child) => child.parent === part.id).map(branch),
    x: 0,
    y: 0,
  });
  const top = parts.filter((part) => part.parent === undefined || !inside.has(part.parent)).map(branch);
  return {
    key: `$feature:${feature.id}`,
    label: feature.label,
    sort: 'feature',
    children: top,
    x: 0,
    y: 0,
  };
}

/** 가지를 왼쪽에서 오른쪽으로 펼쳐요. 잎은 한 줄씩 차지하고 부모는 자식들의 가운데에 놓여요. */
export function layOut(root: Branch): void {
  let rows = 0;
  const place = (branch: Branch, depth: number): void => {
    branch.x = (NODE.width + COLUMN_GAP) * depth;
    for (const child of branch.children) place(child, depth + 1);
    if (branch.children.length) {
      branch.y = Math.round((branch.children[0].y + branch.children.at(-1)!.y) / 2);
    } else {
      branch.y = rows * ROW;
      rows += 1;
    }
  };
  place(root, 0);
}

/** 가지를 그릴 자리예요. 화면은 이것을 받아 그리기만 해요. */
export interface TreeShape {
  bounds: Rect;
  /** 부모에서 자식으로 가는 선이에요. */
  branches: { key: string; points: Point[] }[];
  nodes: Branch[];
  links: { from: string; to: string; kind: LinkKind; points: Point[] }[];
}

export function treeShape(root: Branch, links: Link[]): TreeShape {
  layOut(root);
  const nodes: Branch[] = [];
  const branches: TreeShape['branches'] = [];
  const walk = (branch: Branch): void => {
    nodes.push(branch);
    for (const child of branch.children) {
      const [start, middle] = [branch.x + NODE.width, child.x - COLUMN_GAP / 2];
      const [from, to] = [branch.y + NODE.height / 2, child.y + NODE.height / 2];
      const turn =
        from === to
          ? []
          : [
              { x: middle, y: from },
              { x: middle, y: to },
            ];
      branches.push({ key: child.key, points: [{ x: start, y: from }, ...turn, { x: child.x, y: to }] });
      walk(child);
    }
  };
  walk(root);

  const at = new Map(nodes.map(({ key, x, y }) => [key, { x, y, width: NODE.width, height: NODE.height }]));
  const walls = [...at.values()];
  const lines = route(
    links.map(({ from, to, kind }) => ({
      from: at.get(from)!,
      to: at.get(to)!,
      kind,
      port: LINKS[kind].port,
    })),
    walls,
  );
  return {
    bounds: boundsOf(walls, lines),
    branches,
    nodes,
    links: links.map(({ from, to, kind }, index) => ({ from, to, kind, points: lines[index] })),
  };
}

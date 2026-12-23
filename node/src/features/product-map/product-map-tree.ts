import { NODE_KINDS } from '../code-structure/constants/code-structure.constant.js';
import { NODE_SIZE, PORTS } from './constants/product-map.constant.js';
import type { State } from './entities/product-map-model.entity.js';
import type { ProductMapContent } from './interfaces/product-map-response.interface.js';
import type { TreeShape } from './interfaces/product-map-shape.interface.js';
import { worst } from './product-map-abstract.js';
import type { Card } from './product-map-cards.js';
import { boundsOf } from './product-map-measure.js';
import { route } from './product-map-route.js';

const ROW = NODE_SIZE.height + 16;
const COLUMN_GAP = 72;

/** 기능에서 그 구성요소로, 화면에서 그 요소로 가지를 쳐요. */
function partTree(feature: ProductMapContent['features'][number], view: ProductMapContent): Card {
  const states = new Map<string, State[]>();
  for (const rule of view.rules) {
    for (const target of rule.targets) states.set(target, [...(states.get(target) ?? []), rule.state]);
  }
  const parts = view.parts
    .filter((part) => part.area === feature.id)
    .sort((a, b) => NODE_KINDS.indexOf(a.kind) - NODE_KINDS.indexOf(b.kind));
  const inside = new Set(parts.map((part) => part.id));
  const card = (fields: Pick<Card, 'key' | 'label' | 'sort' | 'state' | 'children'>): Card => ({
    ...fields,
    ...NODE_SIZE,
    note: '',
    switch: false,
    x: 0,
    y: 0,
  });
  const branch = (part: ProductMapContent['parts'][number]): Card =>
    card({
      key: part.id,
      label: part.label,
      sort: part.kind,
      state: worst(states.get(part.id) ?? []),
      children: parts.filter((child) => child.parent === part.id).map(branch),
    });
  return card({
    key: feature.id,
    label: feature.label,
    sort: 'feature',
    children: parts.filter((part) => part.parent === undefined || !inside.has(part.parent)).map(branch),
  });
}

/** 가지를 왼쪽에서 오른쪽으로 펼쳐요. 잎은 한 줄씩 차지하고 부모는 자식들의 가운데에 놓여요. */
function layOut(root: Card): void {
  let rows = 0;
  const place = (branch: Card, depth: number): void => {
    branch.x = (NODE_SIZE.width + COLUMN_GAP) * depth;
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

/** 기능을 구성요소로 펼쳐 놓아요. 연결은 기능 안에서 끝나는 것만 그려요. */
export function treeShape(
  feature: ProductMapContent['features'][number],
  view: ProductMapContent,
): TreeShape {
  const root = partTree(feature, view);
  layOut(root);
  const nodes: TreeShape['nodes'] = [];
  const branches: TreeShape['branches'] = [];
  const walk = ({ children, ...branch }: Card): void => {
    nodes.push(branch);
    for (const child of children) {
      const [start, middle] = [branch.x + branch.width, child.x - COLUMN_GAP / 2];
      const [from, to] = [branch.y + branch.height / 2, child.y + child.height / 2];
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

  const at = new Map(nodes.slice(1).map((node) => [node.key, node]));
  const links = view.links.filter((link) => at.has(link.from) && at.has(link.to));
  const lines = route(
    links.map(({ from, to, kind }) => ({ from: at.get(from)!, to: at.get(to)!, kind, port: PORTS[kind] })),
    nodes,
  );
  return {
    bounds: boundsOf(nodes, lines),
    branches,
    nodes,
    links: links.map(({ from, to, kind }, index) => ({ from, to, kind, points: lines[index] })),
  };
}

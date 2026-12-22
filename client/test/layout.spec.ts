import type { MapView } from '@/entities/map';
import { lay, mapTree, settle } from '@/entities/map/model/cards';
import type { Card } from '@/entities/map/model/cards';
import { mapShape } from '@/entities/map/model/map';
import { STATE_ORDER } from '@/entities/map/model/state';
import { KIND_ORDER, layOut, partTree, treeShape } from '@/entities/map/model/tree';
import { STATES } from '../../node/src/features/product-map/constants/product-map.constant.js';
import { NODE_KINDS } from '../../node/src/features/code-structure/constants/code-structure.constant.js';
import { link, view } from '../../node/test/base.js';

function placed(map: MapView, depth = 2): Map<string, Card> {
  const { cards, seen } = mapTree(map, depth);
  const bonds = map.bonds
    .map((bond): [string, string] => [seen.get(bond.from)!, seen.get(bond.to)!])
    .filter(([source, target]) => source !== target);
  lay(cards, bonds, new Set([seen.get('shoot')!]));
  return new Map(settle(cards).map(([card]) => [card.key, card]));
}

const holds = (outer: Card, inner: Card): boolean =>
  outer.x < inner.x &&
  outer.y < inner.y &&
  inner.x + inner.width < outer.x + outer.width &&
  inner.y + inner.height < outer.y + outer.height;

describe('맵 놓기', () => {
  it('상태와 종류의 순서는 서버와 같아요', () => {
    expect(STATE_ORDER).toEqual(STATES);
    expect(KIND_ORDER).toEqual(NODE_KINDS);
  });

  it('기능을 열면 구성요소가 가지로 보이고 화면 아래에 그 요소가 달려요', () => {
    const map = view();
    const root = partTree(map.features[0], map);
    expect(root.children.map((branch) => branch.key)).toEqual(['icon', 'camera', 'develop']);
    expect(root.children[1].children.map((branch) => branch.key)).toEqual(['camera.shutter']);
    const style = partTree(map.features[1], map);
    expect(style.children.map((branch) => [branch.key, branch.state])).toEqual([
      ['styles', undefined],
      ['camera.dial', undefined],
      ['store', 'unknown'],
    ]);
  });

  it('부모는 자식들의 가운데에 놓여요', () => {
    const map = view();
    const root = partTree(map.features[0], map);
    layOut(root);
    const camera = root.children[1];
    expect(root.y).toBe((root.children[0].y + root.children.at(-1)!.y) / 2);
    expect(root.x).toBeLessThan(camera.x);
    expect(camera.x).toBeLessThan(camera.children[0].x);
  });

  it('결합을 따라 왼쪽에서 오른쪽으로 놓아요', () => {
    const at = placed(view());
    expect(at.get('shoot')!.x).toBeLessThan(at.get('style')!.x);
    expect(at.get('style')!.x).toBeLessThan(at.get('web')!.x);
    expect(at.get('style')!.state).toBe('unknown');
  });

  it('묶음은 안에 든 것을 감싸고 바깥은 묶음 오른쪽에 놓여요', () => {
    const at = placed(view((m) => m.links.push(link('camera', 'web', 'navigate'))));
    expect(holds(at.get('line:cam')!, at.get('product:film')!)).toBe(true);
    expect(['shoot', 'style'].every((key) => holds(at.get('product:film')!, at.get(key)!))).toBe(true);
    expect(at.get('line:cam')!.x + at.get('line:cam')!.width).toBeLessThan(at.get('web')!.x);
  });

  it('접은 묶음은 노드 하나가 되고 안의 결합이 묶음의 결합으로 모여요', () => {
    const map = view();
    const { cards, seen } = mapTree(map, 0);
    expect(cards.map((card) => [card.key, card.note])).toEqual([
      ['line:cam', '제품 1개'],
      ['web', ''],
    ]);
    expect(['shoot', 'style', 'web'].map((key) => seen.get(key))).toEqual(['line:cam', 'line:cam', 'web']);
    expect(mapShape(map, 'line').bonds.map((bond) => [bond.token, bond.from, bond.to])).toEqual([
      ['bond:2', 'line:cam', 'web'],
    ]);
  });

  it('제품끼리의 결합도 한 맵에 그려지고 제품 상자는 겹치지 않아요', () => {
    const map = view((m) => {
      m.products.push({ id: 'album', line: 'cam', label: '앨범', problem: 'p' });
      m.features[1].product = 'album';
    });
    const at = placed(map);
    const [film, album] = [at.get('product:film')!, at.get('product:album')!];
    expect(film.x + film.width).toBeLessThanOrEqual(album.x);
    const bonds = mapShape(map, 'product').bonds.map((bond) => [bond.from, bond.to]);
    expect(bonds).toContainEqual(['product:film', 'product:album']);
  });

  it('맵에는 묶음과 기능과 바깥만 놓여요', () => {
    const shape = mapShape(view(), 'feature');
    expect(shape.boxes.map((card) => card.key)).toEqual(['line:cam', 'product:film']);
    expect(shape.nodes.map((node) => [node.card.key, node.above])).toEqual([
      ['shoot', ['line:cam', 'product:film']],
      ['style', ['line:cam', 'product:film']],
      ['web', []],
    ]);
  });

  it('규칙이 걸린 결합에는 규칙의 상태를 적어요', () => {
    const map = view((m) => m.rules!.push({ id: 'opens', text: '열려요', targets: ['styles', 'web'] }));
    const states = mapShape(map, 'feature').bonds.map((bond) => [bond.from, bond.to, bond.state]);
    expect(states).toContainEqual(['style', 'web', 'none']);
    expect(states).toContainEqual(['shoot', 'style', undefined]);
  });

  it('기능 안의 연결은 구성요소 사이에 그려요', () => {
    const map = view();
    const links = map.links.filter((found) => found.from === 'styles' && found.to === 'store');
    const shape = treeShape(partTree(map.features[1], map), links);
    expect(shape.nodes.map((branch) => branch.key)).toEqual([
      '$feature:style',
      'styles',
      'camera.dial',
      'store',
    ]);
    expect(shape.branches).toHaveLength(3);
    expect(shape.links.map((found) => [found.from, found.to, found.kind])).toEqual([
      ['styles', 'store', 'data'],
    ]);
  });

  it('선은 가로와 세로로만 가고 노드를 지나지 않아요', () => {
    const map = view((m) => {
      for (let index = 0; index < 12; index += 1) {
        const id = `more${index}`;
        m.features.push({ id, product: 'film', label: id, can: 'c', hypothesis: 'h' });
        m.nodes.push({ id: `${id}-view`, kind: 'screen', label: id, feature: id, summary: 's' });
        m.links.push(link(index < 3 ? 'camera' : `more${index % 3}-view`, `${id}-view`, 'navigate'));
        m.links.push(link(`${id}-view`, 'store', 'data'));
        m.links.push(link(`${id}-view`, 'camera', 'navigate'));
      }
    });
    const { bonds, nodes } = mapShape(map, 'feature');
    expect(bonds.length).toBeGreaterThan(30);
    for (const { points } of bonds) {
      points.slice(1).forEach((end, index) => {
        const start = points[index];
        expect(start.x === end.x || start.y === end.y).toBe(true);
        const through = nodes.filter(
          ({ card }) =>
            Math.min(start.x, end.x) < card.x + card.width &&
            Math.max(start.x, end.x) > card.x &&
            Math.min(start.y, end.y) < card.y + card.height &&
            Math.max(start.y, end.y) > card.y,
        );
        expect(through).toEqual([]);
      });
    }
  });

  it('두 노드가 서로 이어져도 두 선이 같은 길로 겹치지 않아요', () => {
    const map = view((m) => m.links.push(link('styles', 'camera', 'navigate')));
    const between = mapShape(map, 'feature').bonds.filter(
      (bond) => bond.kind === 'flow' && bond.from !== 'web' && bond.to !== 'web',
    );
    expect(between.map((bond) => [bond.from, bond.to])).toEqual([
      ['shoot', 'style'],
      ['style', 'shoot'],
    ]);
    const ends = between.flatMap(({ points }) => [points[0], points.at(-1)]);
    expect(new Set(ends.map((point) => JSON.stringify(point))).size).toBe(4);
  });
});

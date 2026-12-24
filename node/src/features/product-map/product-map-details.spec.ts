import { link, view } from '../../../test/base.js';

describe('맵에서 고른 것', () => {
  it('규칙과 결정을 그것이 걸린 구성요소와 기능에만 붙여요', () => {
    const order = { id: 'keeps-order', text: '순서를 지켜요', state: 'unknown' };
    const [shoot, style] = view().features;
    expect(shoot.rules).toEqual([]);
    expect(style.rules).toEqual([order]);
    expect(style.parts.map(({ id, rules, decisions }) => ({ id, rules, decisions }))).toEqual([
      { id: 'camera.dial', rules: [], decisions: [] },
      { id: 'styles', rules: [], decisions: [{ id: 1, label: '결정' }] },
      { id: 'store', rules: [order], decisions: [] },
    ]);
  });

  it('들어오고 나가는 연결마다 건너편의 이름과 종류를 붙여요', () => {
    const {
      features: [shoot, style],
      outside: [web],
    } = view();
    const across = [
      { id: 'style', label: '스타일', kind: 'flow' },
      { id: 'style', label: '스타일', kind: 'data' },
    ];
    expect(shoot).toMatchObject({ outgoing: [across[0]], incoming: [across[1]] });
    expect(style.outgoing).toEqual([
      { id: 'shoot', label: '촬영', kind: 'data' },
      { id: 'web', label: '웹', kind: 'flow' },
    ]);
    expect(web).toMatchObject({ incoming: [across[0]], outgoing: [] });
  });

  it('결합에는 두 끝의 이름과 규칙, 근거가 된 구성요소의 이름을 붙여요', () => {
    const { bonds } = view((m) => {
      m.links.push(link('camera.shutter', 'styles', 'navigate'));
      m.rules!.push({ id: 'opens', text: '열려요', targets: ['styles', 'web'] });
    });
    expect(bonds[0]).toEqual({
      from: { id: 'shoot', label: '촬영' },
      to: { id: 'style', label: '스타일' },
      kind: 'flow',
      basis: [
        { id: expect.any(String), from: '카메라', to: '카메라 › 다이얼' },
        { id: expect.any(String), from: '카메라 › 셔터', to: '스타일 목록' },
      ],
      rules: [],
    });
    expect(bonds.find(({ to }) => to.id === 'web')!.rules).toEqual([
      { id: 'opens', text: '열려요', state: 'none' },
    ]);
  });

  it('제품군과 제품, 기능을 서로 이어서 이름과 기능 수를 함께 담아요', () => {
    const { lines, products, features, featureCount } = view((m) => {
      m.lines.push({ id: 'shop', label: '가게', goal: '팔아요' });
      m.products.push({ id: 'cart', line: 'shop', label: '장바구니', problem: 'p' });
      m.features.push({ id: 'pay', product: 'cart', label: '결제', can: 'c', hypothesis: 'h' });
      m.nodes.push({ id: 'pay-view', kind: 'screen', label: '결제', feature: 'pay', summary: 's' });
      m.links.push(link('camera', 'pay-view', 'navigate'));
    });
    expect(lines.map(({ products }) => products)).toEqual([
      [{ id: 'film', label: '필름', state: 'unknown', featureCount: 2 }],
      [{ id: 'cart', label: '장바구니', state: 'none', featureCount: 1 }],
    ]);
    expect(featureCount).toBe(3);
    expect(products.map(({ line }) => line)).toEqual([
      { label: '카메라', goal: 'g' },
      { label: '가게', goal: '팔아요' },
    ]);
    expect(features.map(({ productLabel }) => productLabel)).toEqual([
      '카메라 › 필름',
      '카메라 › 필름',
      '가게 › 장바구니',
    ]);
  });
});

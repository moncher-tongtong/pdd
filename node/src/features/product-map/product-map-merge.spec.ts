import { FOUND } from '../../../test/base.js';
import type { ProductDefinition } from '../product-definition/entities/product-definition.entity.js';
import { merge, UNDESCRIBED } from './product-map-merge.js';
import { validate } from './product-map-validate.js';

const DESCRIBED: ProductDefinition = {
  title: '맵',
  lines: [],
  products: [],
  features: [],
  nodes: [
    { id: 'icon', code: 'ShopApp', label: '아이콘', summary: 's' },
    { id: 'home', code: 'HomeView', label: '홈', summary: 's' },
    { id: 'home.buy', code: 'HomeView>Button(Buy)', label: '사기', summary: 's' },
  ],
  links: [{ from: 'home.buy', to: 'home-model-buy', label: '결제', when: '누르면' }],
};

describe('구조에 정의 입히기', () => {
  it('설명은 code로 찾아 붙이고 없으면 코드 이름으로 둬요', () => {
    const { model, problems } = merge(DESCRIBED, FOUND);
    expect(model!.nodes.find((node) => node.id === 'home.buy')!.label).toBe('사기');
    expect(model!.nodes.find((node) => node.id === 'home.error-view')!.summary).toBe(UNDESCRIBED);
    expect(problems).toContain('HomeView>ErrorView: 설명이 없어요. product/map.json의 nodes에 code로 적어요');
  });

  it('연결의 말은 설명에서 가져와요', () => {
    const { model } = merge(DESCRIBED, FOUND);
    const buy = model!.links.find((link) => link.from === 'home.buy' && link.to === 'home-model-buy')!;
    expect([buy.label, buy.when]).toEqual(['결제', '누르면']);
  });

  it('코드에 없는 노드와 연결을 설명하면 문제예요', () => {
    const described = structuredClone(DESCRIBED);
    described.nodes.push({ id: 'cart', code: 'CartView', label: '장바구니', summary: 's' });
    described.links.push({ from: 'home', to: 'home.buy', label: 'x' });
    const { problems } = merge(described, FOUND);
    expect(problems).toContain('nodes (cart): 코드에서 찾지 못했어요 (CartView)');
    expect(problems).toContain('links (home → home.buy): 코드에서 찾지 못한 연결이에요');
  });

  it('이름이 한글뿐이라 설명이 없는 요소는 설명 말고 다른 문제를 내지 않아요', () => {
    const found = structuredClone(FOUND);
    found.nodes.push({
      anchor: 'HomeView>Button(지우기)',
      kind: 'element',
      name: '지우기',
      parent: 'HomeView',
    });
    const { model } = merge(DESCRIBED, found);
    expect(validate(model).errors).toEqual(
      ['icon', 'home', 'home-model-buy'].map(
        (id) => `nodes (${id}): 어느 기능의 구성요소인지 feature에 적어요`,
      ),
    );
  });

  it('구조는 설명에 적지 않아요', () => {
    const described = structuredClone(DESCRIBED);
    Object.assign(described.nodes[1], { kind: 'screen' });
    const { model, problems } = merge(described, FOUND);
    expect(model).toBeNull();
    expect(problems).toContain('$.nodes[1].kind: 모르는 키예요');
  });
});

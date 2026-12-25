import { checked, link, node } from '../../../test/base.js';
import type { Mutate } from '../../../test/base.js';

function rejected(mutate: Mutate, expected: string): void {
  const { errors } = checked(mutate);
  expect(
    errors.some((error) => error.includes(expected)),
    errors.join('\n'),
  ).toBe(true);
}

describe('모델 검사', () => {
  it('기본 모델은 통과해요', () => {
    expect(checked().errors).toEqual([]);
  });

  it('모르는 키를 막아요', () => {
    rejected((m) => Object.assign(node(m, 'camera'), { lable: 'x' }), '모르는 키');
  });

  it('element id는 parent id로 시작해요', () => {
    rejected((m) => (node(m, 'camera.dial').id = 'camera-dial'), "'camera.이름' 형식");
  });

  it('점은 element id에만 써요', () => {
    rejected(
      (m) => m.nodes.push({ id: 'camera.web', kind: 'screen', label: 'x', summary: 's' }),
      '마침표(.)는 element id에만',
    );
  });

  it('data 링크는 store에 닿아요', () => {
    rejected((m) => m.links.push(link('camera', 'styles', 'data')), '한쪽 끝이 store나 external');
  });

  it('navigate는 process로 가지 않아요', () => {
    rejected((m) => m.links.push(link('styles', 'develop', 'navigate')), '이 종류로 가지 않아요');
  });

  it('화면과 그 요소는 링크로 잇지 않아요', () => {
    rejected((m) => m.links.push(link('camera', 'camera.dial', 'trigger')), '화면과 그 요소');
  });

  it('같은 연결은 한 번만 적어요', () => {
    rejected((m) => m.links.push(link('icon', 'camera', 'navigate')), '같은 연결');
  });

  it('기능의 화면은 entry에서 닿아야 해요', () => {
    rejected((m) => m.links.shift(), '갈 수 없어요');
  });

  it('구성요소는 기능에 속해야 해요', () => {
    rejected((m) => delete node(m, 'develop').feature, '어느 기능의 구성요소인지');
  });

  it('store는 data 링크가 있어야 해요', () => {
    rejected(
      (m) => (m.links = m.links.filter((found) => found.kind !== 'data')),
      '이 노드에 연결된 링크가 없어요',
    );
  });

  it('기능에는 노드가 있어야 해요', () => {
    rejected(
      (m) => m.features.push({ id: 'gallery', product: 'film', label: 'x', can: 'c', hypothesis: 'h' }),
      '이 기능에 넣은 노드가 없어요',
    );
  });

  it('기능은 products에 있는 제품에 속해요', () => {
    rejected((m) => (m.features[1].product = 'album'), 'products에 없는 제품이에요 (album)');
  });

  it('제품은 lines에 있는 제품군에 속해요', () => {
    rejected((m) => (m.products[0].line = 'social'), 'lines에 없는 제품군이에요 (social)');
  });

  it('제품군에는 제품이 있어야 해요', () => {
    rejected((m) => m.lines.push({ id: 'social', label: 'x', goal: 'g' }), '이 제품군에 넣은 제품이 없어요');
  });

  it('제품에는 기능이 있어야 해요', () => {
    rejected(
      (m) => m.products.push({ id: 'album', line: 'cam', label: 'x', problem: 'p' }),
      '이 제품에 넣은 기능이 없어요',
    );
  });

  it('노드의 기능은 features에 있어야 해요', () => {
    rejected((m) => (node(m, 'styles').feature = 'gallery'), 'features에 없는 기능');
  });

  it('앱 밖 노드는 기능에 넣지 않아요', () => {
    rejected((m) => (node(m, 'web').feature = 'style'), 'external은 기능에 넣지 않아요');
  });

  it('요소는 parent의 기능을 따르고 바깥 노드는 스스로 맵 노드예요', () => {
    const { areas } = checked((m) =>
      m.nodes.push({ id: 'styles.order', kind: 'element', label: 'x', parent: 'styles', summary: 's' }),
    );
    expect(['styles.order', 'camera.shutter', 'web'].map((id) => areas.get(id))).toEqual([
      'style',
      'shoot',
      'web',
    ]);
  });

  it('규칙의 대상이 있어야 해요', () => {
    rejected((m) => (m.rules![0].targets = ['nope']), '없는 노드예요 (nope)');
  });

  it('테스트는 suite와 이름으로 적어요', () => {
    rejected((m) => (m.rules![0].tests = ['keeps order']), "'Suite/테스트 이름' 형식");
  });
});

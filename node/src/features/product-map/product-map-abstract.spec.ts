import { owed, ownSwitches, ruleState, testErrors, withdrawProblems } from './product-map-abstract.js';
import type { FeatureMap } from './entities/feature-map.entity.js';
import { BASE, featureMap, link, node } from '../../../test/base.js';
import type { Mutate } from '../../../test/base.js';

const ends = (made: FeatureMap): string[] =>
  made.bonds.map((bond) => `${bond.source} ${bond.target} ${bond.kind}`);

describe('규칙의 상태', () => {
  it('규칙 상태는 테스트 결과를 따라요', () => {
    const rule = { tests: ['A/one', 'A/two'] };
    const results = (outcomes: Record<string, string>) => ({ ranAt: 0, outcomes });
    expect(ruleState({}, results({ 'A/one': 'passed' }))).toBe('none');
    expect(ruleState({}, undefined, true)).toBe('screen');
    expect(ruleState(rule, results({ 'A/one': 'failed' }), true)).toBe('fail');
    expect(ruleState(rule)).toBe('unknown');
    expect(ruleState(rule, results({ 'A/one': 'passed', 'A/two': 'passed', 'B/x': 'failed' }))).toBe('pass');
    expect(ruleState(rule, results({ 'A/one': 'passed', 'A/two': 'failed' }))).toBe('fail');
    expect(ruleState(rule, results({ 'A/one': 'passed', 'A/two': 'skipped' }))).toBe('unknown');
    expect(ruleState(rule, results({ 'A/one': 'passed' }))).toBe('unknown');
  });

  it('규칙의 테스트는 스캐너가 찾은 테스트에 있어야 해요', () => {
    expect(testErrors(BASE, ['StoreTests/keeps order'])).toEqual([]);
    expect(testErrors(BASE, ['StoreTests/drops order'])).toEqual([
      'rules (keeps-order): 코드에서 찾지 못한 테스트예요 (StoreTests/keeps order)',
    ]);
  });
});

describe('결합과 의존', () => {
  it('다른 기능의 구성요소가 이어지면 기능 사이에 결합이 있어요', () => {
    expect(ends(featureMap().made).sort()).toEqual([
      'shoot style flow',
      'style shoot data',
      'style web flow',
    ]);
  });

  it('처리가 다른 기능의 요소 상태를 바꾸면 데이터 결합이에요', () => {
    const { made } = featureMap((m) => m.links.push(link('develop', 'camera.dial', 'trigger')));
    expect(ends(made)).toContain('shoot style data');
  });

  it('거쳐야만 닿는 기능에 의존하고 모두가 의존하는 기능이 핵심이에요', () => {
    const { made } = featureMap();
    expect(Object.fromEntries(made.depends)).toEqual({ shoot: [], style: ['shoot'] });
    expect([...made.core]).toEqual(['shoot']);
  });

  it('규칙은 맵 노드나 결합에 붙어요', () => {
    const { made } = featureMap((m) => {
      m.rules!.push({ id: 'uses-style', text: 'x', targets: ['store', 'develop'] });
      m.rules!.push({ id: 'apart', text: 'x', targets: ['camera', 'web'] });
    });
    expect(Object.fromEntries(made.rules)).toEqual({ style: ['keeps-order'] });
    expect(
      made.bonds
        .filter((bond) => bond.rules.length)
        .map((bond) => [bond.source, bond.target, bond.kind, bond.rules]),
    ).toEqual([['style', 'shoot', 'data', ['uses-style']]]);
    expect(made.problems).toEqual([
      'rules (apart): 규칙은 맵 노드 하나나 서로 연결된 두 맵 노드에만 붙일 수 있어요 (shoot, web)',
    ]);
  });

  it('핵심이 아닌 기능은 한 플래그로 거둘 수 있어야 해요', () => {
    const some: Mutate = (m) => {
      for (const id of ['styles', 'store']) node(m, id).flags = ['styles'];
    };
    const partly = featureMap(some);
    expect(withdrawProblems(partly.model, partly.made)).toEqual([
      'features (style): 구성요소를 모두 끄는 플래그가 없어서 이 기능을 끌 수 없어요 (camera.dial)',
    ]);
    const whole = featureMap((m) => {
      some(m);
      node(m, 'camera.dial').flags = ['styles'];
    });
    expect(Object.fromEntries(whole.made.switches)).toEqual({ shoot: [], style: ['styles'] });
    expect(withdrawProblems(whole.model, whole.made)).toEqual([]);
  });

  it('들어오는 곳이 있는 기능은 원격 플래그가 없어도 돼요', () => {
    const { model, made } = featureMap((m) => {
      m.nodes.push({ id: 'widget', kind: 'entry', label: '위젯', feature: 'style', summary: 's' });
      m.links.push(link('widget', 'styles', 'navigate'));
    });
    expect([...made.core]).toEqual([]);
    expect(withdrawProblems(model, made)).toEqual([]);
  });

  it('제품의 기능을 모두 끄는 플래그는 제품을 거두는 플래그예요', () => {
    const { model, made } = featureMap((m) => {
      for (const part of m.nodes) {
        if (part.kind !== 'external') part.flags = part.feature === 'style' ? ['film', 'styles'] : ['film'];
      }
    });
    expect(Object.fromEntries(made.withdraws)).toEqual({ film: ['film'] });
    expect(model.features.map((feature) => ownSwitches(feature, made))).toEqual([[], ['styles']]);
  });

  it('핵심은 같은 제품의 기능끼리 따져요', () => {
    const { made } = featureMap((m) => {
      m.products.push({ id: 'album', line: 'cam', label: 'x', problem: 'p' });
      m.features[1].product = 'album';
    });
    expect([...made.core]).toEqual(['shoot', 'style']);
  });

  it('바깥과의 결합에 붙은 규칙은 기능이 맡아요', () => {
    const { model, made } = featureMap((m) => {
      m.rules!.push({ id: 'credits', text: 'x', targets: ['styles', 'web'] });
      m.rules!.push({ id: 'uses-style', text: 'x', targets: ['store', 'develop'] });
    });
    expect(owed('style', model, made)).toEqual(['keeps-order', 'credits']);
    expect(owed('shoot', model, made)).toEqual([]);
  });
});

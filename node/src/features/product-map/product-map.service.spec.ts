import { node, QUIET_SCANNER, split } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteCodeStructureRepository } from '../../infrastructure/sqlite/sqlite-code-structure.repository.js';
import { SqliteProductDefinitionRepository } from '../../infrastructure/sqlite/sqlite-product-definition.repository.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { ProductMapResponse } from './interfaces/product-map-response.interface.js';
import { ProductMapService } from './product-map.service.js';

/** 사람이 화면으로 확인하기로 한 규칙이 `screenRules`예요. */
function mapsOf({ definition, structure }: ReturnType<typeof split>, screenRules: string[] = []) {
  const database = new ProjectDatabase(':memory:');
  const definitions = new ProductDefinitionService(new SqliteProductDefinitionRepository(database));
  const structures = new CodeStructureService(new SqliteCodeStructureRepository(database), QUIET_SCANNER);
  definitions.receive(definition);
  expect(structures.receive(structure)).toEqual([]);
  const prds = { screenRules: () => screenRules } as RequestPrdService;
  return { definitions, structures, maps: new ProductMapService(definitions, structures, prds) };
}
const chartedOf = (made: ReturnType<typeof split>, screenRules?: string[]): ProductMapResponse =>
  mapsOf(made, screenRules).maps.charted();

it('본 것이 그대로면 계산해 둔 맵을 내놓고, 하나라도 바뀌면 다시 계산해요', () => {
  const made = split();
  const screenRules: string[] = [];
  const { maps, definitions, structures } = mapsOf(made, screenRules);
  const seen = [maps.charted()];
  expect(maps.charted()).toBe(seen[0]);
  for (const change of [
    () => screenRules.push('keeps-order'),
    () => definitions.receive(structuredClone(made.definition)),
    () => structures.receive(structuredClone(made.structure)),
  ]) {
    change();
    expect(seen).not.toContain(maps.charted());
    seen.push(maps.charted());
  }
});

it('기능 목록은 급한 상태부터 모으고, 실패한 기능에는 깨진 규칙을 적어요', () => {
  const made = split((model) => {
    for (const id of ['camera.dial', 'styles', 'store']) node(model, id).flags = ['dial'];
  });
  made.structure.results = { ranAt: 0, outcomes: { 'StoreTests/keeps order': 'failed' } };
  const product = { id: 'film', label: '필름' };
  expect(chartedOf(made).map!.roster).toEqual([
    {
      state: 'fail',
      features: [
        { id: 'style', label: '스타일', text: '순서를 지켜요', product, flags: ['dial'], ruleCount: 1 },
      ],
    },
    {
      state: 'none',
      features: [{ id: 'shoot', label: '촬영', text: 'c', product, flags: [], ruleCount: 0 }],
    },
  ]);
});

it('아이디어를 붙일 자리를 모두, 붙인 뒤와 같은 이름으로 내놓아요', () => {
  const { maps, definitions } = mapsOf(split());
  const places = maps.charted().places!;
  expect(places.map(({ label }) => label)).toEqual([
    '카메라',
    '카메라 › 필름',
    '카메라 › 필름 › 촬영',
    '카메라 › 필름 › 스타일',
  ]);
  for (const place of places) expect(definitions.named(place)).toEqual(place);
});

describe('화면으로 확인하는 규칙', () => {
  it('테스트가 없는 규칙과 갈라서 보여 주고, 기능의 상태를 끌어내리지 않아요', () => {
    const made = split((model) => {
      model.rules!.push({ id: 'dots', text: '점이 보여요', targets: ['store'] });
    });
    made.structure.results = { ranAt: 0, outcomes: { 'StoreTests/keeps order': 'passed' } };
    const states = (screenRules: string[]): string[] => {
      const [, style] = chartedOf(made, screenRules).map!.features;
      return [style.state, ...style.rules.map(({ state }) => state)];
    };
    expect(states([])).toEqual(['none', 'pass', 'none']);
    expect(states(['dots'])).toEqual(['pass', 'pass', 'screen']);
  });
});

describe('플래그와 이벤트', () => {
  const charted = () => {
    const made = split((model) => {
      for (const id of ['camera.dial', 'styles', 'store']) node(model, id).flags = ['dial'];
      node(model, 'develop').events = ['developed'];
    });
    made.structure.flags = [{ name: 'dial', key: 'dial_on', uses: [{ file: 'Camera.swift', line: 3 }] }];
    made.structure.events = [
      { name: 'developed', key: 'film_developed', uses: [{ file: 'Develop.swift', line: 9 }] },
      { name: 'shared', key: 'shared', uses: [] },
    ];
    return chartedOf(made);
  };

  it('쓰는 기능에 코드에서 쓴 곳과 함께 붙여 내놓아요', () => {
    const dial = { name: 'dial', key: 'dial_on', uses: [{ file: 'Camera.swift', line: 3 }] };
    const developed = {
      name: 'developed',
      key: 'film_developed',
      uses: [{ file: 'Develop.swift', line: 9 }],
    };
    const features = charted().map!.features.map(({ id, usedFlags, events }) => ({ id, usedFlags, events }));
    expect(features).toEqual([
      { id: 'shoot', usedFlags: [], events: [developed] },
      { id: 'style', usedFlags: [dial], events: [] },
    ]);
  });

  it('선언만 하고 코드에서 쓰지 않으면 문제예요', () => {
    expect(charted().problems).toEqual(['events (shared): 쓰는 코드가 없어요: Event.shared']);
  });
});

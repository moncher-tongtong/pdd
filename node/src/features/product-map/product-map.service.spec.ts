import { node, split } from '../../../test/base.js';
import { MemoryCodeStructureRepository } from '../../infrastructure/memory/memory-code-structure.repository.js';
import { MemoryProductDefinitionRepository } from '../../infrastructure/memory/memory-product-definition.repository.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import { ProductMapService } from './product-map.service.js';

/** 사람이 화면으로 확인하기로 한 규칙이 `screenRules`일 때의 맵이에요. */
function chartedOf({ definition, structure }: ReturnType<typeof split>, screenRules: string[] = []) {
  const definitions = new ProductDefinitionService(new MemoryProductDefinitionRepository());
  const structures = new CodeStructureService(new MemoryCodeStructureRepository());
  definitions.receive(definition);
  expect(structures.receive(structure)).toEqual([]);
  const prds = { screenRules: () => screenRules } as RequestPrdService;
  return new ProductMapService(definitions, structures, prds).charted();
}

describe('화면으로 확인하는 규칙', () => {
  it('테스트가 없는 규칙과 갈라서 보여 주고, 기능의 상태를 끌어내리지 않아요', () => {
    const made = split((model) => {
      model.rules!.push({ id: 'dots', text: '점이 보여요', targets: ['store'] });
    });
    made.structure.results = { ranAt: 0, outcomes: { 'StoreTests/keeps order': 'passed' } };
    const states = (screenRules: string[]): string[] => {
      const { features, rules } = chartedOf(made, screenRules).map!;
      return [features[1].state, ...rules.map(({ state }) => state)];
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

  it('코드에서 쓴 곳이 놓인 기능을 붙여 내놓아요', () => {
    const { map } = charted();
    expect(map!.flags).toEqual([
      { name: 'dial', key: 'dial_on', uses: [{ file: 'Camera.swift', line: 3 }], features: ['style'] },
    ]);
    expect(map!.events.map(({ name, features }) => ({ name, features }))).toEqual([
      { name: 'developed', features: ['shoot'] },
      { name: 'shared', features: [] },
    ]);
    expect(map!.features.map(({ id, events }) => ({ id, events }))).toEqual([
      { id: 'shoot', events: ['developed'] },
      { id: 'style', events: [] },
    ]);
  });

  it('선언만 하고 코드에서 쓰지 않으면 문제예요', () => {
    expect(charted().problems).toEqual(['events (shared): 코드에서 Event.shared로 쓰는 곳이 없어요']);
  });
});

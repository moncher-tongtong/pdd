import { node, split } from '../../../test/base.js';
import { MemoryCodeStructureRepository } from '../../infrastructure/memory/memory-code-structure.repository.js';
import { MemoryProductDefinitionRepository } from '../../infrastructure/memory/memory-product-definition.repository.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { ProductMapService } from './product-map.service.js';

describe('플래그와 이벤트', () => {
  const charted = () => {
    const { definition, structure } = split((model) => {
      for (const id of ['camera.dial', 'styles', 'store']) node(model, id).flags = ['dial'];
      node(model, 'develop').events = ['developed'];
    });
    structure.flags = [{ name: 'dial', key: 'dial_on', uses: [{ file: 'Camera.swift', line: 3 }] }];
    structure.events = [
      { name: 'developed', key: 'film_developed', uses: [{ file: 'Develop.swift', line: 9 }] },
      { name: 'shared', key: 'shared', uses: [] },
    ];
    const definitions = new ProductDefinitionService(new MemoryProductDefinitionRepository());
    const structures = new CodeStructureService(new MemoryCodeStructureRepository());
    definitions.receive(definition);
    expect(structures.receive(structure)).toEqual([]);
    return new ProductMapService(definitions, structures).charted();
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

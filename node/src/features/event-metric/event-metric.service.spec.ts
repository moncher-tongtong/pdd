import { ALL_ON, FOUND } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteCodeStructureRepository } from '../../infrastructure/sqlite/sqlite-code-structure.repository.js';
import { Place } from '../../place.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { EventMetricService } from './event-metric.service.js';
import { MetricSource } from './interfaces/metric-source.interface.js';

function service(read: MetricSource['read']): EventMetricService {
  const structures = new CodeStructureService(
    new SqliteCodeStructureRepository(new ProjectDatabase(':memory:')),
  );
  structures.receive({
    ...FOUND,
    events: [{ name: 'bought', key: 'item_bought', uses: [{ file: 'A.swift', line: 1 }] }],
  });
  return new EventMetricService(
    structures,
    new (class extends MetricSource {
      read = read;
    })(),
    new Place('shop', 'maker', '/data/projects/shop'),
    ALL_ON,
  );
}

describe('이벤트 지표', () => {
  it('코드의 이벤트마다 지표를 붙여요', async () => {
    const read = await service(async (keys) =>
      Object.fromEntries(keys.map((key) => [key, { '7일 횟수': 12 }])),
    ).read();
    expect(read).toEqual({
      events: [{ key: 'item_bought', metrics: [{ label: '7일 횟수', value: 12 }] }],
      notes: [],
    });
  });

  it('원격을 잇지 않았거나 실패하면 지표 없이 까닭을 적어요', async () => {
    expect(await service(async () => undefined).read()).toEqual({
      events: [{ key: 'item_bought', metrics: [] }],
      notes: ['지표를 읽을 서비스를 연결하지 않았어요'],
    });
    const failed = await service(async () => {
      throw new Error('503');
    }).read();
    expect(failed.notes).toEqual(['지표를 읽지 못했어요 (503)']);
  });
});

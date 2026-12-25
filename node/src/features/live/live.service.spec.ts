import { Subject } from 'rxjs';
import { MANAGER, NO_MAC } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteStoredChanges, TABLE_TOPICS } from '../../infrastructure/sqlite/sqlite-stored-changes.js';
import { Place } from '../../place.js';
import type { IdeaService } from '../idea/idea.service.js';
import type { ProductMapService } from '../product-map/product-map.service.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { Topic } from './entities/live.entity.js';
import { LiveService } from './live.service.js';

const stub = <Service>(service: object): Service => service as Service;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('표마다 화면이 다시 받을 주제를 정해 뒀어요', () => {
  const tables = new ProjectDatabase(':memory:').all(
    "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name",
  );
  expect(Object.keys(TABLE_TOPICS).toSorted()).toEqual(tables.map(({ name }) => name));
});

it('적은 것과 메모리에만 있는 것, 그 조직의 사람과 꺼 둔 기능, 이은 Mac이 바뀌면 알리고, 잇달아 바뀌면 묶어서 알려요', () => {
  const [own, shared] = [new ProjectDatabase(':memory:'), new SharedDatabase(':memory:')];
  const [written, quiet] = [new Subject<void>(), new Subject<void>()];
  const macs = new Subject<string>();
  const live = new LiveService(
    new SqliteStoredChanges(own, shared, 'maker'),
    stub<ProductMapService>({ changes: quiet }),
    stub<IdeaService>({ changes: quiet }),
    stub<RequestChatService>({ changes: quiet, written }),
    stub<RequestPrdService>({ changes: quiet }),
    { ...NO_MAC, changes: macs },
    new Place('shop', 'maker', '/data/projects/shop'),
  );
  const told: Topic[] = [];
  live.topics.subscribe((topic) => told.push(topic));

  own.all('SELECT * FROM task');
  shared.changes.next('studio');
  shared.switches.next('studio');
  macs.next('cafe');
  expect(told).toEqual([]);
  shared.changes.next('maker');
  own.run("INSERT INTO agent_setting (created_at, author, job, body) VALUES (1, ?, 'chat', '{}')", MANAGER);
  for (let letter = 0; letter < 50; letter++) written.next();
  macs.next('shop');
  expect(told).toEqual(['team', 'reply', 'build']);
  vi.runAllTimers();
  expect(told).toEqual(['team', 'reply', 'build', 'team', 'reply']);
  shared.switches.next('maker');
  vi.runAllTimers();
  expect(told.slice(5)).toEqual(['team', 'map']);
});

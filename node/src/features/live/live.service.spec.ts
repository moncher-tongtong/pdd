import { Subject } from 'rxjs';
import { SqliteDatabase, TABLES } from '../../infrastructure/sqlite/sqlite-database.js';
import { SqliteStoredChanges, TABLE_TOPICS } from '../../infrastructure/sqlite/sqlite-stored-changes.js';
import type { IdeaService } from '../idea/idea.service.js';
import type { ProductMapService } from '../product-map/product-map.service.js';
import type { RequestBuildService } from '../request-build/request-build.service.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import type { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { Topic } from './entities/live.entity.js';
import { LiveService } from './live.service.js';

const stub = <Service>(service: object): Service => service as Service;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('표마다 화면이 다시 받을 주제를 정해 뒀어요', () => {
  const tables = [...TABLES.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map(([, table]) => table);
  expect(Object.keys(TABLE_TOPICS).toSorted()).toEqual(tables.toSorted());
});

it('적은 것과 메모리에만 있는 것이 바뀌면 알리고, 잇달아 바뀌면 묶어서 알려요', () => {
  const database = new SqliteDatabase(':memory:');
  const [written, quiet] = [new Subject<void>(), new Subject<void>()];
  const live = new LiveService(
    new SqliteStoredChanges(database),
    stub<ProductMapService>({ changes: quiet }),
    stub<IdeaService>({ changes: quiet }),
    stub<RequestChatService>({ changes: quiet, written }),
    stub<RequestPrdService>({ changes: quiet }),
    stub<RequestBuildService>({ progress: quiet }),
  );
  const told: Topic[] = [];
  live.topics.subscribe((topic) => told.push(topic));

  database.all('SELECT * FROM team');
  database.run("INSERT INTO session (hash, member, expires_at) VALUES ('h', 'owner', 1)");
  expect(told).toEqual([]);
  database.run("INSERT INTO team (created_at, author, body) VALUES (1, 'owner', '{}')");
  for (let letter = 0; letter < 50; letter++) written.next();
  expect(told).toEqual(['team', 'reply']);
  vi.runAllTimers();
  expect(told).toEqual(['team', 'reply', 'reply']);
});

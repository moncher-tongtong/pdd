import { Subject } from 'rxjs';
import { PROJECT_TABLES, ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SHARED_TABLES, SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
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
  const tables = [...(PROJECT_TABLES + SHARED_TABLES).matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map(
    ([, table]) => table,
  );
  expect(Object.keys(TABLE_TOPICS).toSorted()).toEqual(tables.toSorted());
});

it('적은 것과 메모리에만 있는 것이 바뀌면 알리고, 잇달아 바뀌면 묶어서 알려요', () => {
  const [own, shared] = [new ProjectDatabase(':memory:'), new SharedDatabase(':memory:')];
  const [written, quiet] = [new Subject<void>(), new Subject<void>()];
  const live = new LiveService(
    new SqliteStoredChanges(own, shared),
    stub<ProductMapService>({ changes: quiet }),
    stub<IdeaService>({ changes: quiet }),
    stub<RequestChatService>({ changes: quiet, written }),
    stub<RequestPrdService>({ changes: quiet }),
    stub<RequestBuildService>({ progress: quiet }),
  );
  const told: Topic[] = [];
  live.topics.subscribe((topic) => told.push(topic));

  own.all('SELECT * FROM task');
  shared.run("INSERT INTO organization (id, created_at) VALUES ('maker', 1)");
  expect(told).toEqual([]);
  shared.run("INSERT INTO person (id, created_at, name) VALUES ('owner', 1, '나')");
  own.run("INSERT INTO agent_choice (created_at, author, agent) VALUES (1, 'owner', 'codex')");
  for (let letter = 0; letter < 50; letter++) written.next();
  expect(told).toEqual(['team', 'reply']);
  vi.runAllTimers();
  expect(told).toEqual(['team', 'reply', 'team', 'reply']);
});

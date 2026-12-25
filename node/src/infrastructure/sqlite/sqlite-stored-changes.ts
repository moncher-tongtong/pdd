import { filter, map, merge, mergeMap } from 'rxjs';
import type { Observable } from 'rxjs';
import type { Topic } from '../../features/live/entities/live.entity.js';
import { StoredChanges } from '../../features/live/interfaces/stored-changes.interface.js';
import type { ProjectDatabase } from './project-database.js';
import type { SharedDatabase } from './shared-database.js';

/** 내주지 않는 표는 비워 둬요. 프로젝트의 표를 더하고 여기에 적지 않으면 테스트가 실패해요. */
export const TABLE_TOPICS: Record<string, Topic | undefined> = {
  idea: 'idea',
  idea_opinion: 'idea',
  idea_participant: 'idea',
  idea_summary: 'idea',
  feature_request: 'request',
  chat_message: 'chat',
  chat_session: undefined,
  prd: 'prd',
  prd_writing: 'prd',
  task: 'task',
  build: 'build',
  build_step: 'build',
  build_change: undefined,
  build_shot: undefined,
  scan: undefined,
  agent_setting: 'team',
  release: 'release',
  release_item: 'release',
  release_look: 'release',
  release_server: 'release',
  release_setting: 'release',
  removed_request: undefined,
};

export class SqliteStoredChanges extends StoredChanges {
  readonly topics: Observable<Topic>;

  /**
   * 조직의 사람과 프로젝트는 팀의 화면에 함께 나와서, 어느 것이 바뀌었든 `team`으로 알려요.
   *
   * 꺼 둔 기능은 요청과 결정, 에이전트를 고르는 화면에도 맵에도 까닭이 나와서 `team`과 `map`으로 함께 알려요.
   */
  constructor(own: ProjectDatabase, shared: SharedDatabase, organization: string) {
    super();
    this.topics = merge(
      own.writes.pipe(map((table) => TABLE_TOPICS[table])),
      shared.changes.pipe(map((changed) => (changed === organization ? 'team' : undefined))),
      shared.switches.pipe(
        filter((changed) => changed === organization),
        mergeMap(() => ['team', 'map'] as const),
      ),
    ).pipe(filter((topic) => topic !== undefined));
  }
}

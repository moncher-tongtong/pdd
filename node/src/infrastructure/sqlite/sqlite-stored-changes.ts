import { filter, map, merge } from 'rxjs';
import type { Observable } from 'rxjs';
import type { Topic } from '../../features/live/entities/live.entity.js';
import { StoredChanges } from '../../features/live/interfaces/stored-changes.interface.js';
import type { ProjectDatabase } from './project-database.js';
import type { SharedDatabase } from './shared-database.js';

/** 프로젝트가 내주지 않는 표는 비워 둬요. 표를 더하고 여기에 적지 않으면 테스트가 실패해요. */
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
  agent_choice: 'team',
  person: 'team',
  session: undefined,
  sign_in: undefined,
  invite: 'team',
  organization: undefined,
  workspace: undefined,
  workspace_member: 'team',
  project: 'team',
  team: 'team',
  mute: undefined,
};

export class SqliteStoredChanges extends StoredChanges {
  readonly topics: Observable<Topic>;

  constructor(own: ProjectDatabase, shared: SharedDatabase) {
    super();
    this.topics = merge(own.writes, shared.writes).pipe(
      map((table) => TABLE_TOPICS[table]),
      filter((topic) => topic !== undefined),
    );
  }
}

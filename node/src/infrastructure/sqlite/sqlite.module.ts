import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { Module } from '@nestjs/common';
import { AccountRepository } from '../../features/account/interfaces/account-repository.interface.js';
import { AgentRepository } from '../../features/agent/interfaces/agent-repository.interface.js';
import { TaskRepository } from '../../features/task/interfaces/task-repository.interface.js';
import { IdeaRepository } from '../../features/idea/interfaces/idea-repository.interface.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import { RequestChatRepository } from '../../features/request-chat/interfaces/request-chat-repository.interface.js';
import { RequestPrdRepository } from '../../features/request-prd/interfaces/request-prd-repository.interface.js';
import { RequestBuildRepository } from '../../features/request-build/interfaces/request-build-repository.interface.js';
import { StoredChanges } from '../../features/live/interfaces/stored-changes.interface.js';
import { TeamRepository } from '../../features/team/interfaces/team-repository.interface.js';
import { SqliteDatabase } from './sqlite-database.js';
import { SqliteAccountRepository } from './sqlite-account.repository.js';
import { SqliteAgentRepository } from './sqlite-agent.repository.js';
import { SqliteTaskRepository } from './sqlite-task.repository.js';
import { SqliteIdeaRepository } from './sqlite-idea.repository.js';
import { SqliteFeatureRequestRepository } from './sqlite-feature-request.repository.js';
import { SqliteRequestChatRepository } from './sqlite-request-chat.repository.js';
import { SqliteRequestPrdRepository } from './sqlite-request-prd.repository.js';
import { SqliteRequestBuildRepository } from './sqlite-request-build.repository.js';
import { SqliteStoredChanges } from './sqlite-stored-changes.js';
import { SqliteTeamRepository } from './sqlite-team.repository.js';

/** 앱 폴더를 지워도 남게 홈 폴더에 둬요. 앱은 서버를 띄운 폴더의 이름으로 갈라요. */
@Module({
  providers: [
    {
      provide: SqliteDatabase,
      useFactory: () => new SqliteDatabase(join(homedir(), '.pdd', basename(process.cwd()), 'pdd.db')),
    },
    {
      provide: StoredChanges,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteStoredChanges(database),
    },
    {
      provide: AccountRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteAccountRepository(database),
    },
    {
      provide: AgentRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteAgentRepository(database),
    },
    {
      provide: IdeaRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteIdeaRepository(database),
    },
    {
      provide: FeatureRequestRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteFeatureRequestRepository(database),
    },
    {
      provide: RequestChatRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteRequestChatRepository(database),
    },
    {
      provide: RequestPrdRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteRequestPrdRepository(database),
    },
    {
      provide: RequestBuildRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteRequestBuildRepository(database),
    },
    {
      provide: TeamRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteTeamRepository(database),
    },
    {
      provide: TaskRepository,
      inject: [SqliteDatabase],
      useFactory: (database: SqliteDatabase) => new SqliteTaskRepository(database),
    },
  ],
  exports: [
    StoredChanges,
    AccountRepository,
    AgentRepository,
    TaskRepository,
    IdeaRepository,
    FeatureRequestRepository,
    RequestChatRepository,
    RequestPrdRepository,
    RequestBuildRepository,
    TeamRepository,
  ],
})
export class SqliteModule {}

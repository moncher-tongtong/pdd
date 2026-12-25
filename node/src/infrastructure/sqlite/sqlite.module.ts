import { join } from 'node:path';
import { Module } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { AgentRepository } from '../../features/agent/interfaces/agent-repository.interface.js';
import { CodeStructureRepository } from '../../features/code-structure/interfaces/code-structure-repository.interface.js';
import { DirectoryRepository } from '../../features/directory/interfaces/directory-repository.interface.js';
import { TaskRepository } from '../../features/task/interfaces/task-repository.interface.js';
import { IdeaRepository } from '../../features/idea/interfaces/idea-repository.interface.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import { MuteRepository } from '../../features/notice/interfaces/mute-repository.interface.js';
import { ProductDefinitionRepository } from '../../features/product-definition/interfaces/product-definition-repository.interface.js';
import { ReleaseRepository } from '../../features/release/interfaces/release-repository.interface.js';
import { RequestChatRepository } from '../../features/request-chat/interfaces/request-chat-repository.interface.js';
import { RequestPrdRepository } from '../../features/request-prd/interfaces/request-prd-repository.interface.js';
import { RequestBuildRepository } from '../../features/request-build/interfaces/request-build-repository.interface.js';
import { StoredChanges } from '../../features/live/interfaces/stored-changes.interface.js';
import { TeamRepository } from '../../features/team/interfaces/team-repository.interface.js';
import { Place } from '../../place.js';
import { ProjectDatabase } from './project-database.js';
import { SharedDatabase } from './shared-database.js';
import { SqliteCodeStructureRepository } from './sqlite-code-structure.repository.js';
import { SqliteDirectoryRepository } from './sqlite-directory.repository.js';
import { SqliteAgentRepository } from './sqlite-agent.repository.js';
import { SqliteTaskRepository } from './sqlite-task.repository.js';
import { SqliteIdeaRepository } from './sqlite-idea.repository.js';
import { SqliteFeatureRequestRepository } from './sqlite-feature-request.repository.js';
import { SqliteMuteRepository } from './sqlite-mute.repository.js';
import { SqliteProductDefinitionRepository } from './sqlite-product-definition.repository.js';
import { SqliteReleaseRepository } from './sqlite-release.repository.js';
import { SqliteRequestChatRepository } from './sqlite-request-chat.repository.js';
import { SqliteRequestPrdRepository } from './sqlite-request-prd.repository.js';
import { SqliteRequestBuildRepository } from './sqlite-request-build.repository.js';
import { SqliteStoredChanges } from './sqlite-stored-changes.js';
import { SqliteTeamRepository } from './sqlite-team.repository.js';

/** 프로젝트 하나의 일을 둬요. */
@Module({
  providers: [
    {
      provide: ProjectDatabase,
      inject: [Place],
      useFactory: ({ data }: Place) => new ProjectDatabase(join(data, 'pdd.db')),
    },
    {
      provide: StoredChanges,
      inject: [ProjectDatabase, SharedDatabase, Place],
      useFactory: (own: ProjectDatabase, shared: SharedDatabase, { organization }: Place) =>
        new SqliteStoredChanges(own, shared, organization),
    },
    {
      provide: AgentRepository,
      inject: [ProjectDatabase, SharedDatabase, Place],
      useFactory: (database: ProjectDatabase, shared: SharedDatabase, { id }: Place) =>
        new SqliteAgentRepository(database, shared, id),
    },
    {
      provide: ProductDefinitionRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteProductDefinitionRepository(database),
    },
    {
      provide: CodeStructureRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteCodeStructureRepository(database),
    },
    {
      provide: IdeaRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteIdeaRepository(database),
    },
    {
      provide: FeatureRequestRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteFeatureRequestRepository(database),
    },
    {
      provide: RequestChatRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteRequestChatRepository(database),
    },
    {
      provide: RequestPrdRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteRequestPrdRepository(database),
    },
    {
      provide: RequestBuildRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteRequestBuildRepository(database),
    },
    {
      provide: ReleaseRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteReleaseRepository(database),
    },
    {
      provide: TeamRepository,
      inject: [SharedDatabase],
      useFactory: (database: SharedDatabase) => new SqliteTeamRepository(database),
    },
    {
      provide: DirectoryRepository,
      inject: [SharedDatabase],
      useFactory: (database: SharedDatabase) => new SqliteDirectoryRepository(database),
    },
    {
      provide: TaskRepository,
      inject: [ProjectDatabase],
      useFactory: (database: ProjectDatabase) => new SqliteTaskRepository(database),
    },
    {
      provide: MuteRepository,
      inject: [SharedDatabase],
      useFactory: (database: SharedDatabase) => new SqliteMuteRepository(database),
    },
  ],
  exports: [
    StoredChanges,
    AgentRepository,
    TaskRepository,
    MuteRepository,
    ProductDefinitionRepository,
    CodeStructureRepository,
    IdeaRepository,
    FeatureRequestRepository,
    RequestChatRepository,
    RequestPrdRepository,
    RequestBuildRepository,
    ReleaseRepository,
    TeamRepository,
    DirectoryRepository,
  ],
})
export class SqliteModule implements OnApplicationShutdown {
  constructor(private readonly database: ProjectDatabase) {}

  onApplicationShutdown(): void {
    this.database.close();
  }
}

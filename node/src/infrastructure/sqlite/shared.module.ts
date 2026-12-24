import { join } from 'node:path';
import { Module } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { AccountRepository } from '../../features/account/interfaces/account-repository.interface.js';
import { DirectoryRepository } from '../../features/directory/interfaces/directory-repository.interface.js';
import { MuteRepository } from '../../features/notice/interfaces/mute-repository.interface.js';
import { TeamRepository } from '../../features/team/interfaces/team-repository.interface.js';
import { Settings } from '../../settings.js';
import { SharedDatabase } from './shared-database.js';
import { SqliteAccountRepository } from './sqlite-account.repository.js';
import { SqliteDirectoryRepository } from './sqlite-directory.repository.js';
import { SqliteMuteRepository } from './sqlite-mute.repository.js';
import { SqliteTeamRepository } from './sqlite-team.repository.js';

/** 모든 프로젝트가 함께 쓰는 사람과 조직을 둬요. */
@Module({
  providers: [
    {
      provide: SharedDatabase,
      inject: [Settings],
      useFactory: ({ data }: Settings) => new SharedDatabase(join(data, 'pdd.db')),
    },
    {
      provide: AccountRepository,
      inject: [SharedDatabase],
      useFactory: (database: SharedDatabase) => new SqliteAccountRepository(database),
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
      provide: MuteRepository,
      inject: [SharedDatabase],
      useFactory: (database: SharedDatabase) => new SqliteMuteRepository(database),
    },
  ],
  exports: [SharedDatabase, AccountRepository, TeamRepository, DirectoryRepository, MuteRepository],
})
export class SharedModule implements OnApplicationShutdown {
  constructor(private readonly database: SharedDatabase) {}

  onApplicationShutdown(): void {
    this.database.close();
  }
}

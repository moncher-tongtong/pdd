import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { Module } from '@nestjs/common';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import { SqliteFeatureRequestRepository } from './sqlite-feature-request.repository.js';

/** 앱 폴더를 지워도 남게 홈 폴더에 둬요. 앱은 서버를 띄운 폴더의 이름으로 갈라요. */
@Module({
  providers: [
    {
      provide: FeatureRequestRepository,
      useFactory: () =>
        new SqliteFeatureRequestRepository(join(homedir(), '.pdd', basename(process.cwd()), 'pdd.db')),
    },
  ],
  exports: [FeatureRequestRepository],
})
export class SqliteModule {}

import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import { FileFeatureRequestRepository } from './file-feature-request.repository.js';

/** 서버를 띄운 폴더를 앱 저장소로 보고 그 안의 `.pdd`에 둬요. */
@Module({
  providers: [
    {
      provide: FeatureRequestRepository,
      useFactory: () => new FileFeatureRequestRepository(join(process.cwd(), '.pdd/requests')),
    },
  ],
  exports: [FeatureRequestRepository],
})
export class FileModule {}

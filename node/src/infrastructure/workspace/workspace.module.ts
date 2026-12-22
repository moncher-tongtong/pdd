import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { AppWorkspace } from '../../features/feature-request/interfaces/app-workspace.interface.js';
import { FeatureRequestRepository } from '../../features/feature-request/interfaces/feature-request-repository.interface.js';
import { FileFeatureRequestRepository } from './file-feature-request.repository.js';
import { GitAppWorkspace } from './git-app-workspace.js';

const APP = process.cwd();
const REQUESTS = join(APP, '.pdd/requests');

/** 서버를 띄운 폴더를 앱 저장소로 보고 요청과 그 사본을 `.pdd/requests`에 둬요. */
@Module({
  providers: [
    { provide: FeatureRequestRepository, useFactory: () => new FileFeatureRequestRepository(REQUESTS) },
    { provide: AppWorkspace, useFactory: () => new GitAppWorkspace(APP, REQUESTS) },
  ],
  exports: [FeatureRequestRepository, AppWorkspace],
})
export class WorkspaceModule {}

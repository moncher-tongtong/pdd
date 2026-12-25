import { Module } from '@nestjs/common';
import { WorkflowIdentity } from '../../features/map-sync/interfaces/workflow-identity.interface.js';
import { GitHub } from '../../features/sign-in/interfaces/github.interface.js';
import { Settings } from '../../settings.js';
import { ActionsIdentity } from './actions-identity.js';
import { HttpGitHub } from './http-github.js';

@Module({
  providers: [
    { provide: GitHub, inject: [Settings], useFactory: ({ github }: Settings) => new HttpGitHub(github) },
    {
      provide: WorkflowIdentity,
      inject: [Settings],
      useFactory: ({ github, url }: Settings) => new ActionsIdentity(github.actions, url),
    },
  ],
  exports: [GitHub, WorkflowIdentity],
})
export class GitHubModule {}

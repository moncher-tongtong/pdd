import { Module } from '@nestjs/common';
import { GitHub } from '../../features/sign-in/interfaces/github.interface.js';
import { Settings } from '../../settings.js';
import { HttpGitHub } from './http-github.js';

@Module({
  providers: [
    { provide: GitHub, inject: [Settings], useFactory: ({ github }: Settings) => new HttpGitHub(github) },
  ],
  exports: [GitHub],
})
export class GitHubModule {}

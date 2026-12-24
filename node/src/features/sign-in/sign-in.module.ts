import { Module } from '@nestjs/common';
import { GitHubModule } from '../../infrastructure/github/github.module.js';
import { SignInService } from './sign-in.service.js';

/** 사람을 GitHub에 보냈다가 돌아온 사람이 누구인지 알아봐요. */
@Module({
  imports: [GitHubModule],
  providers: [SignInService],
  exports: [SignInService],
})
export class SignInModule {}

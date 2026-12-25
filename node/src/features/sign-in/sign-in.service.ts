import { createHash, randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { GitHub } from './interfaces/github.interface.js';
import type { GitHubUser } from './interfaces/github.interface.js';

/** GitHub이 콜백에 실어 준 것과, 브라우저가 들고 있던 쿠키예요. */
interface Returned {
  cookie?: string;
  code?: string;
  state?: string;
  error?: string;
}

/** 로그인을 시작한 쪽만 아는 `verifier`를 드러내지 않고 먼저 보여 주는 값이에요(PKCE의 `S256`). */
export const challengeOf = (verifier: string): string =>
  createHash('sha256').update(verifier).digest('base64url');

export const secret = (): string => randomBytes(32).toString('base64url');

const callbackOf = (origin: string): string => `${origin}/sign-in/github/callback`;

/** GitHub으로 로그인을 시작하고 마쳐요. 누구를 받을지와 무엇으로 기억할지는 부른 쪽이 정해요. */
@Injectable()
export class SignInService {
  private readonly logger = new Logger(SignInService.name);

  constructor(private readonly gitHub: GitHub) {}

  /**
   * `cookie`는 돌아올 때까지 브라우저에 두고, 브라우저는 `location`으로 보내요. `carry`는 돌아온 뒤에 그대로 받아요.
   *
   * 끝내지 않는 사람이 많아도 쌓이는 것이 없게, 돌아와서 맞춰 볼 것은 서버에 두지 않고 쿠키에 담아요.
   */
  begin(origin: string, carry: string): { cookie: string; location: string } {
    const [state, verifier] = [secret(), secret()];
    const location = this.gitHub.signInUrl({
      state,
      challenge: challengeOf(verifier),
      callback: callbackOf(origin),
    });
    return { cookie: [state, verifier, carry].join('.'), location };
  }

  /** `problem`은 로그인하지 못한 사람에게 보여 줄 까닭이에요. */
  async finish(
    origin: string,
    { cookie, code, state, error }: Returned,
  ): Promise<{ user: GitHubUser; carry: string } | { problem: string }> {
    const [begun, verifier, carry] = cookie?.split('.') ?? [];
    if (!begun || begun !== state)
      return {
        problem: '로그인을 시작한 브라우저가 아니거나 시간이 너무 지났어요. 앱에서 다시 로그인해 주세요.',
      };
    if (error === 'access_denied') return { problem: 'GitHub 로그인을 취소했어요.' };
    try {
      if (!code) throw new Error(`GitHub이 코드를 주지 않았어요: ${error}`);
      return { user: await this.gitHub.userFor({ code, verifier, callback: callbackOf(origin) }), carry };
    } catch (failure) {
      this.logger.error(failure);
      return { problem: 'GitHub 계정을 확인하지 못했어요. 잠시 뒤에 다시 로그인해 주세요.' };
    }
  }
}

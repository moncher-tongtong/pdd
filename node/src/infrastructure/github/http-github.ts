import { GitHub } from '../../features/sign-in/interfaces/github.interface.js';
import type { GitHubUser } from '../../features/sign-in/interfaces/github.interface.js';
import type { Settings } from '../../settings.js';

const TIMEOUT_MS = 10_000;

/** GitHub App의 로그인이에요. 받은 토큰은 누구인지 한 번 묻는 데만 쓰고 두지 않아요. */
export class HttpGitHub extends GitHub {
  constructor(private readonly settings: Settings['github']) {
    super();
  }

  signInUrl({ state, challenge, callback }: Parameters<GitHub['signInUrl']>[0]): string {
    const url = new URL('/login/oauth/authorize', this.settings.web);
    url.search = new URLSearchParams({
      client_id: this.settings.id,
      redirect_uri: callback,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      // 로그아웃한 뒤에 다른 계정으로 들어올 수 있게 늘 고르게 해요.
      prompt: 'select_account',
    }).toString();
    return url.href;
  }

  async userFor({ code, verifier, callback }: Parameters<GitHub['userFor']>[0]): Promise<GitHubUser> {
    const token = await this.tokenFor(code, verifier, callback);
    const { id, login, name } = await json<{ id: number; login: string; name: string | null }>(
      new URL('/user', this.settings.api),
      { headers: { authorization: `Bearer ${token}` } },
    );
    return { id, login, name: name ?? undefined };
  }

  private async tokenFor(code: string, verifier: string, callback: string): Promise<string> {
    const answer = await json<{ access_token: string } | { error: string }>(
      new URL('/login/oauth/access_token', this.settings.web),
      {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: new URLSearchParams({
          client_id: this.settings.id,
          client_secret: this.settings.secret,
          code,
          code_verifier: verifier,
          redirect_uri: callback,
        }),
      },
    );
    // 받지 않아도 200으로 답해요.
    if ('error' in answer) throw new Error(`GitHub이 로그인 코드를 거부했어요: ${answer.error}`);
    return answer.access_token;
  }
}

async function json<Answer>(url: URL, request: RequestInit): Promise<Answer> {
  const response = await fetch(url, { ...request, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url.origin}${url.pathname}: ${response.status} 응답을 받았어요`);
  return (await response.json()) as Answer;
}

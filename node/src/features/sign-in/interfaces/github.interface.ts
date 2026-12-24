/** GitHub이 알려 준 사람이에요. */
export interface GitHubUser {
  /** 이름을 바꿔도 그대로예요. */
  id: number;
  /** 바꿀 수 있고, 바꾸면 다른 사람이 쓸 수도 있어요. */
  login: string;
  /** 프로필에 이름을 적지 않았으면 없어요. */
  name?: string;
}

/** 사람을 GitHub에 보내 로그인하게 하고, 돌아온 사람이 누구인지 물어요. */
export abstract class GitHub {
  /** 사람을 보낼 주소예요. 로그인하면 GitHub이 `callback`으로 돌려보내요. */
  abstract signInUrl(asked: { state: string; challenge: string; callback: string }): string;
  /** GitHub이 받지 않거나 답하지 않으면 던져요. */
  abstract userFor(returned: { code: string; verifier: string; callback: string }): Promise<GitHubUser>;
}

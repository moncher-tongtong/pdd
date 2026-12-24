const TIMEOUT_MS = 30_000;

/** Fly.io의 Machines API를 조직 토큰으로 불러요. */
export class FlyApi {
  constructor(
    private readonly token: string,
    private readonly url: string,
  ) {}

  /** 토큰으로 그 조직을 볼 수 있는지 봐요. */
  async checkOrg(org: string): Promise<void> {
    const response = await this.send(`/apps?${new URLSearchParams({ org_slug: org }).toString()}`);
    if (response.status === 401)
      throw new Error('Fly.io가 토큰을 받지 않았어요. 토큰을 모두 복사했는지 봐요.');
    if (response.status === 403 || response.status === 404)
      throw new Error(`이 토큰으로는 조직을 볼 수 없어요: ${org}`);
    await accepted(response);
  }

  async ensureApp(name: string, org: string): Promise<void> {
    const found = await this.send(`/apps/${name}`);
    if (found.status !== 404) return accepted(found);
    return accepted(
      await this.send('/apps', { method: 'POST', body: JSON.stringify({ name, org_slug: org }) }),
    );
  }

  /** 떠 있는 서버의 이미지예요. 아직 올린 적이 없으면 없어요. */
  async image(app: string): Promise<string | undefined> {
    const response = await this.send(`/apps/${app}/machines`);
    await accepted(response);
    const [machine] = (await response.json()) as { config: { image: string } }[];
    return machine?.config.image;
  }

  private async send(path: string, options: RequestInit = {}): Promise<Response> {
    try {
      return await fetch(`${this.url}/v1${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new Error('Fly.io에 닿지 못했어요. 이은 Mac의 인터넷 연결을 봐요.', { cause: error });
    }
  }
}

async function accepted(response: Response): Promise<void> {
  if (!response.ok) throw new Error(`Fly.io가 받지 않았어요(${response.status}). ${await response.text()}`);
}

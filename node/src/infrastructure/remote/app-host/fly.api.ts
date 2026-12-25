const TIMEOUT_MS = 30_000;

/** 앱마다 하나씩 만드는 Postgres예요. 도쿄에 있고, 처음에는 가장 작은 Developer 요금제예요. */
const POSTGRES = { region: 'nrt', plan: 'dev-256', pg_major_version: '18', postgis_enabled: false };

interface Postgres {
  id: string;
  name: string;
  status: string;
}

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

  async hasSecret(app: string, name: string): Promise<boolean> {
    const response = await this.send(`/apps/${app}/secrets`);
    await accepted(response);
    const { secrets } = (await response.json()) as { secrets: { name: string }[] };
    return secrets.some((secret) => secret.name === name);
  }

  /** 만들다가 멈춘 것이 있으면 새로 만들지 않고 그것을 써요. */
  async ensurePostgres(name: string, org: string): Promise<Postgres> {
    const listed = await this.send(`/postgres?${new URLSearchParams({ org_slug: org }).toString()}`);
    await accepted(listed);
    const { data } = (await listed.json()) as { data: Postgres[] };
    return data.find((postgres) => postgres.name === name) ?? this.createPostgres(name, org);
  }

  async postgres(id: string): Promise<Postgres> {
    return postgresIn(await this.send(`/postgres/${id}`));
  }

  private async createPostgres(name: string, org: string): Promise<Postgres> {
    const body = JSON.stringify({ ...POSTGRES, name, org_slug: org });
    return postgresIn(await this.send('/postgres', { method: 'POST', body }));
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

async function postgresIn(response: Response): Promise<Postgres> {
  await accepted(response);
  return ((await response.json()) as { data: Postgres }).data;
}

async function accepted(response: Response): Promise<void> {
  if (!response.ok) throw new Error(`Fly.io가 받지 않았어요(${response.status}). ${await response.text()}`);
}

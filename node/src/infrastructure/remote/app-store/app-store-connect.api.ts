import { createPrivateKey, sign } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import { setTimeout as rest } from 'node:timers/promises';
import type { StoreKey } from '../../../features/release/interfaces/app-store.interface.js';

const TIMEOUT_MS = 30_000;
/** Apple은 20분보다 오래 쓰는 토큰을 받지 않아요. */
const TOKEN_SECONDS = 10 * 60;
const TRIES = 3;
const RETRY_MS = 1000;

/** App Store Connect가 주는 것 하나예요. 쓰는 칸은 부르는 쪽이 적어요. */
export interface Resource<Attributes = object> {
  type: string;
  id: string;
  attributes: Attributes;
  relationships?: Record<string, { data?: { type: string; id: string } | null }>;
}

type Method = 'GET' | 'POST' | 'PATCH';

/** App Store Connect API를 팀 열쇠로 불러요. */
export class AppStoreConnect {
  private readonly secret: KeyObject;

  constructor(
    private readonly key: StoreKey,
    private readonly url: string,
  ) {
    try {
      this.secret = createPrivateKey(key.secret);
    } catch {
      throw new Error('키 파일이 아니에요. App Store Connect에서 받은 .p8 파일을 골라 주세요.');
    }
  }

  async list<Attributes>(path: string, query: Record<string, string> = {}): Promise<Resource<Attributes>[]> {
    const found: Resource<Attributes>[] = [];
    let next: string | undefined =
      `${this.url}${path}?${new URLSearchParams({ limit: '200', ...query }).toString()}`;
    while (next) {
      const page: { data: Resource<Attributes>[]; links?: { next?: string } } = await this.read(next);
      found.push(...page.data);
      next = page.links?.next;
    }
    return found;
  }

  async one<Attributes>(path: string): Promise<Resource<Attributes>> {
    return (await this.read<{ data: Resource<Attributes> }>(`${this.url}${path}`)).data;
  }

  /** `related`는 이어 둘 것의 종류와 id예요. */
  async create(
    type: string,
    attributes: object,
    related: Record<string, [string, string]>,
  ): Promise<Resource> {
    const data = { type, attributes, relationships: linked(related) };
    const { data: made } = (await this.send('POST', `${this.url}/v1/${type}`, { data })) as {
      data: Resource;
    };
    return made;
  }

  async update(
    type: string,
    id: string,
    attributes: object,
    related: Record<string, [string, string]> = {},
  ): Promise<void> {
    const data = { type, id, attributes, relationships: linked(related) };
    await this.send('PATCH', `${this.url}/v1/${type}/${id}`, { data });
  }

  /** 읽기만 하는 것은 잠깐 끊겨도 다시 물어요. */
  private async read<Answer>(url: string): Promise<Answer> {
    for (let left = TRIES - 1; ; left--)
      try {
        return (await this.send('GET', url)) as Answer;
      } catch (error) {
        if (!left || error instanceof Refused) throw error;
        await rest(RETRY_MS);
      }
  }

  private async send(method: Method, url: string, body?: object): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${this.token()}`, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new Error(
        'App Store Connect에 연결하지 못했어요. 연결한 Mac이 인터넷에 접속돼 있는지 확인해 주세요.',
        { cause: error },
      );
    }
    if (response.ok) return response.json();
    const why = await reasonIn(response);
    if (response.status === 401)
      throw new Refused(
        `App Store Connect가 키를 거부했어요. 키가 지워졌거나 Issuer ID나 키 ID가 맞지 않아요. ${why}`,
      );
    const told = `App Store Connect가 요청을 거부했어요(${response.status}). ${why}`;
    throw response.status === 429 || response.status >= 500 ? new Error(told) : new Refused(told);
  }

  private token(): string {
    const { issuer, key } = this.key;
    const now = Math.floor(Date.now() / 1000);
    const parts = [
      { alg: 'ES256', kid: key, typ: 'JWT' },
      { iss: issuer, iat: now, exp: now + TOKEN_SECONDS, aud: 'appstoreconnect-v1' },
    ].map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'));
    const content = parts.join('.');
    const signed = sign('sha256', Buffer.from(content), { key: this.secret, dsaEncoding: 'ieee-p1363' });
    return `${content}.${signed.toString('base64url')}`;
  }
}

/** 다시 물어도 같은 답일 거절이에요. */
class Refused extends Error {}

const linked = (related: Record<string, [string, string]>): object =>
  Object.fromEntries(Object.entries(related).map(([name, [type, id]]) => [name, { data: { type, id } }]));

interface Problem {
  detail?: string;
  title?: string;
  /** 심사에 낼 수 없을 때 채워야 하는 칸마다 까닭이 있어요. */
  meta?: { associatedErrors?: Record<string, Problem[]> };
}

async function reasonIn(response: Response): Promise<string> {
  const { errors = [] } = (await response.json().catch(() => ({}))) as { errors?: Problem[] };
  const all = errors.flatMap((error) => [error, ...Object.values(error.meta?.associatedErrors ?? {}).flat()]);
  return [...new Set(all.map(({ detail, title }) => detail ?? title))].filter(Boolean).join('\n');
}

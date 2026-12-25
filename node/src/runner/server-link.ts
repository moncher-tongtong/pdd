import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const { version } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'package.json'), 'utf8')) as {
  version: string;
};

/** 서버는 할 일이 생길 때까지 25초를 붙잡고 있기도 해요. 그보다 오래 답이 없으면 Mac이 잠든 사이에 끊긴 것으로 봐요. */
const PATIENCE_MS = 40_000;
/** 느린 회선에서 1밀리초에 보내는 바이트예요. 20MB면 5분쯤 더 기다려요. */
const BYTES_PER_MS = 70;

const LONGEST_WAIT_MS = 30_000;

export interface Answered {
  status: number;
  body: string;
}

/** 서버 하나와, 거기서 이 Mac을 알아보는 열쇠예요. */
export class ServerLink {
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  async send(
    method: 'POST' | 'PUT',
    path: string,
    body: string | Buffer,
    signal: AbortSignal,
  ): Promise<Answered> {
    const limit = AbortSignal.timeout(PATIENCE_MS + Math.ceil(Buffer.byteLength(body) / BYTES_PER_MS));
    const response = await fetch(new URL(path, this.url), {
      method,
      headers: {
        authorization: `Bearer ${this.token}`,
        'content-type': 'application/json',
        'pdd-version': version,
      },
      body,
      signal: AbortSignal.any([signal, limit]),
    });
    return { status: response.status, body: await response.text() };
  }
}

export const isAccepted = ({ status }: Answered): boolean => status >= 200 && status < 300;

/** 서버가 사람에게 보여 주려고 적은 말이에요. NestJS의 예외처럼 `{ message }`에 담아 줘요. */
export function sentence({ status, body }: Answered): string {
  try {
    const { message } = JSON.parse(body) as { message?: unknown };
    if (typeof message === 'string') return message;
  } catch {
    // 앞에 둔 프록시는 JSON이 아닌 것으로 답하기도 해요.
  }
  return `서버가 요청을 거부했어요. ${status} ${body}`.trim();
}

/** `fetch`는 왜 실패했는지를 `cause`에 담아요. */
export const whyFailed = ({ message, cause }: Error): string =>
  cause instanceof Error ? `${message}: ${cause.message}` : message;

/** `signal`이 오면 그만 쉬어요. */
export const rest = (milliseconds: number, signal: AbortSignal): Promise<void> =>
  setTimeout(milliseconds, undefined, { signal }).catch(() => {});

/** 이어서 실패할수록 오래 쉬고, 서버가 다시 떴을 때 모두 한꺼번에 몰리지 않게 조금씩 다르게 쉬어요. */
export const restAfter = (failures: number, signal: AbortSignal): Promise<void> =>
  rest(Math.min(LONGEST_WAIT_MS, 1000 * 2 ** failures) * (0.5 + Math.random() / 2), signal);

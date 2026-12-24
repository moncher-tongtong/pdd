import { FlagSource } from '../../../features/remote-flag/interfaces/flag-source.interface.js';
import type { RemoteFlagState } from '../../../features/remote-flag/interfaces/flag-source.interface.js';
import { MetricSource } from '../../../features/event-metric/interfaces/metric-source.interface.js';
import type { EventMetrics } from '../../../features/event-metric/interfaces/metric-source.interface.js';

const TIMEOUT_MS = 5000;

/** 다리 서버가 실패하면 그 까닭을 NestJS 예외처럼 `{ message }`에 담아 줘요. 담겨 있으면 함께 던져요. */
async function getJson<T>(url: URL): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    const { message } = (await response.json().catch(() => ({}))) as { message?: unknown };
    const reason = typeof message === 'string' ? `: ${message}` : '';
    throw new Error(`${url.origin}${url.pathname}: ${response.status} 응답을 받았어요${reason}`);
  }
  return (await response.json()) as T;
}

/**
 * 원격 설정 앞에 둔 다리 서버에서 플래그를 읽어요. 주소가 없으면 잇지 않은 거예요.
 *
 * `GET <주소>`가 `{ "flags": { "<키>": "on" | "off" | "partial" } }`로 답해야 해요.
 */
export class HttpFlagSource extends FlagSource {
  constructor(private readonly url?: string) {
    super();
  }

  async read(): Promise<Record<string, RemoteFlagState> | undefined> {
    if (!this.url) return undefined;
    const body = await getJson<{ flags?: Record<string, RemoteFlagState> }>(new URL(this.url));
    return body.flags ?? {};
  }
}

/**
 * 분석 도구 앞에 둔 다리 서버에서 이벤트의 지표를 읽어요. 주소가 없으면 잇지 않은 거예요.
 *
 * `GET <주소>?events=<키>,<키>`가 `{ "events": { "<키>": { "<지표 이름>": <수> } } }`로 답해야 해요.
 */
export class HttpMetricSource extends MetricSource {
  constructor(private readonly url?: string) {
    super();
  }

  async read(keys: string[]): Promise<EventMetrics | undefined> {
    if (!this.url) return undefined;
    const url = new URL(this.url);
    url.searchParams.set('events', keys.join(','));
    const body = await getJson<{ events?: EventMetrics }>(url);
    return body.events ?? {};
  }
}

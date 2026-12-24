import { GoogleAuth } from 'google-auth-library';
import { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import type { EventMetrics } from '../../features/event-metric/interfaces/metric-source.interface.js';
import { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import type { RemoteFlagState } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import type { Env } from '../workspace/mise-env.js';
import { GoogleAnalyticsSource } from './firebase/google-analytics.source.js';
import { GoogleRemoteConfigSource } from './firebase/google-remote-config.source.js';
import { HttpFlagSource, HttpMetricSource } from './http/http-remote.source.js';

const auth = (env: Env): GoogleAuth =>
  new GoogleAuth({
    keyFilename: env.GOOGLE_APPLICATION_CREDENTIALS,
    scopes: [
      'https://www.googleapis.com/auth/firebase.remoteconfig',
      'https://www.googleapis.com/auth/analytics.readonly',
    ],
  });

export const flagSourceIn = (env: Env): FlagSource =>
  env.FIREBASE_PROJECT_ID
    ? new GoogleRemoteConfigSource(auth(env), env.FIREBASE_PROJECT_ID)
    : new HttpFlagSource(env.PDD_FLAGS_URL);

export const metricSourceIn = (env: Env): MetricSource =>
  env.GA4_PROPERTY_ID
    ? new GoogleAnalyticsSource(auth(env), env.GA4_PROPERTY_ID)
    : new HttpMetricSource(env.PDD_METRICS_URL);

/** 읽을 때마다 환경 변수를 다시 봐서, 원격을 바꿔 적어도 서버를 다시 띄우지 않아요. */
export class ChosenFlagSource extends FlagSource {
  constructor(private readonly env: () => Promise<Env>) {
    super();
  }

  async read(): Promise<Record<string, RemoteFlagState> | undefined> {
    return flagSourceIn(await this.env()).read();
  }
}

/** `ChosenFlagSource`처럼 읽을 때마다 골라요. */
export class ChosenMetricSource extends MetricSource {
  constructor(private readonly env: () => Promise<Env>) {
    super();
  }

  async read(keys: string[]): Promise<EventMetrics | undefined> {
    return metricSourceIn(await this.env()).read(keys);
  }
}

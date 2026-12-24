import { GoogleAuth } from 'google-auth-library';
import type { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import type { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import type { Env } from '../workspace/mise-env.js';
import { GoogleAnalyticsSource } from './firebase/google-analytics.source.js';
import { GoogleRemoteConfigSource } from './firebase/google-remote-config.source.js';
import { HttpFlagSource, HttpMetricSource } from './http/http-remote.source.js';

/** 서비스 계정 키를 `GOOGLE_APPLICATION_CREDENTIALS`에 적지 않으면 `gcloud auth application-default login`의 로그인을 써요. */
const auth = (env: Env): GoogleAuth =>
  new GoogleAuth({
    keyFilename: env.GOOGLE_APPLICATION_CREDENTIALS,
    scopes: [
      'https://www.googleapis.com/auth/firebase.remoteconfig',
      'https://www.googleapis.com/auth/analytics.readonly',
    ],
  });

/** 앱 저장소의 mise 환경 변수에 `FIREBASE_PROJECT_ID`가 없으면 `PDD_FLAGS_URL`에 적은 다리 서버로 읽어요. */
export const flagSourceIn = (env: Env): FlagSource =>
  env.FIREBASE_PROJECT_ID
    ? new GoogleRemoteConfigSource(auth(env), env.FIREBASE_PROJECT_ID)
    : new HttpFlagSource(env.PDD_FLAGS_URL);

/** 앱 저장소의 mise 환경 변수에 `GA4_PROPERTY_ID`가 없으면 `PDD_METRICS_URL`에 적은 다리 서버로 읽어요. */
export const metricSourceIn = (env: Env): MetricSource =>
  env.GA4_PROPERTY_ID
    ? new GoogleAnalyticsSource(auth(env), env.GA4_PROPERTY_ID)
    : new HttpMetricSource(env.PDD_METRICS_URL);

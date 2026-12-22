import { Test } from '@nestjs/testing';
import { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import { GoogleAnalyticsSource } from './firebase/google-analytics.source.js';
import { GoogleRemoteConfigSource } from './firebase/google-remote-config.source.js';
import { HttpFlagSource, HttpMetricSource } from './http/http-remote.source.js';
import { RemoteModule } from './remote.module.js';

async function sources(): Promise<[FlagSource, MetricSource]> {
  const module = await Test.createTestingModule({ imports: [RemoteModule] }).compile();
  return [module.get(FlagSource), module.get(MetricSource)];
}

describe('원격을 고르는 모듈', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('Firebase 프로젝트와 GA4 속성을 적으면 Firebase를 읽어요', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', 'app');
    vi.stubEnv('GA4_PROPERTY_ID', '123');
    const [flags, metrics] = await sources();
    expect(flags).toBeInstanceOf(GoogleRemoteConfigSource);
    expect(metrics).toBeInstanceOf(GoogleAnalyticsSource);
  });

  it('Firebase를 적지 않으면 다리 서버를 읽어요', async () => {
    vi.stubEnv('FIREBASE_PROJECT_ID', '');
    vi.stubEnv('GA4_PROPERTY_ID', '');
    const [flags, metrics] = await sources();
    expect(flags).toBeInstanceOf(HttpFlagSource);
    expect(metrics).toBeInstanceOf(HttpMetricSource);
  });
});

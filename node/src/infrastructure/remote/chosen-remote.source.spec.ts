import { flagSourceIn, metricSourceIn } from './chosen-remote.source.js';
import { GoogleAnalyticsSource } from './firebase/google-analytics.source.js';
import { GoogleRemoteConfigSource } from './firebase/google-remote-config.source.js';
import { HttpFlagSource, HttpMetricSource } from './http/http-remote.source.js';

describe('원격 고르기', () => {
  it('Firebase 프로젝트와 GA4 속성을 적으면 Firebase를 읽어요', () => {
    expect(flagSourceIn({ FIREBASE_PROJECT_ID: 'app' })).toBeInstanceOf(GoogleRemoteConfigSource);
    expect(metricSourceIn({ GA4_PROPERTY_ID: '123' })).toBeInstanceOf(GoogleAnalyticsSource);
  });

  it('Firebase를 적지 않으면 다리 서버를 읽어요', () => {
    expect(flagSourceIn({ FIREBASE_PROJECT_ID: '' })).toBeInstanceOf(HttpFlagSource);
    expect(metricSourceIn({ GA4_PROPERTY_ID: '' })).toBeInstanceOf(HttpMetricSource);
  });
});

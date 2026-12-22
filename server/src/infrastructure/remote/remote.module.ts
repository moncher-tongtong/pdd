import { Module } from '@nestjs/common';
import { GoogleAuth } from 'google-auth-library';
import { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import { GoogleAnalyticsSource } from './firebase/google-analytics.source.js';
import { GoogleRemoteConfigSource } from './firebase/google-remote-config.source.js';
import { HttpFlagSource, HttpMetricSource } from './http/http-remote.source.js';

/**
 * 원격 설정과 분석 도구를 환경 변수를 보고 골라 이어요.
 *
 * - `FIREBASE_PROJECT_ID`, `GA4_PROPERTY_ID`를 적으면 Firebase의 Remote Config와 GA4를 읽어요.
 *   인증은 Google의 기본 사용자 인증 정보(ADC)를 써요. 서비스 계정 키를 `GOOGLE_APPLICATION_CREDENTIALS`에 적거나
 *   `gcloud auth application-default login`으로 로그인해요.
 * - 그 밖의 원격은 `PDD_FLAGS_URL`, `PDD_METRICS_URL`에 적은 다리 서버로 읽어요.
 */
@Module({
  providers: [
    {
      provide: GoogleAuth,
      useFactory: () =>
        new GoogleAuth({
          scopes: [
            'https://www.googleapis.com/auth/firebase.remoteconfig',
            'https://www.googleapis.com/auth/analytics.readonly',
          ],
        }),
    },
    {
      provide: FlagSource,
      inject: [GoogleAuth],
      useFactory: (auth: GoogleAuth) => {
        const projectId = process.env.FIREBASE_PROJECT_ID;
        return projectId
          ? new GoogleRemoteConfigSource(auth, projectId)
          : new HttpFlagSource(process.env.PDD_FLAGS_URL || undefined);
      },
    },
    {
      provide: MetricSource,
      inject: [GoogleAuth],
      useFactory: (auth: GoogleAuth) => {
        const propertyId = process.env.GA4_PROPERTY_ID;
        return propertyId
          ? new GoogleAnalyticsSource(auth, propertyId)
          : new HttpMetricSource(process.env.PDD_METRICS_URL || undefined);
      },
    },
  ],
  exports: [FlagSource, MetricSource],
})
export class RemoteModule {}

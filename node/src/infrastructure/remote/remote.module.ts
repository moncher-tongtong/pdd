import { Module } from '@nestjs/common';
import { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import { Place } from '../../place.js';
import { miseEnv } from '../workspace/mise-env.js';
import { ChosenFlagSource, ChosenMetricSource } from './chosen-remote.source.js';

/**
 * 원격 설정과 분석 도구를 앱 저장소의 환경 변수를 보고 골라 이어요.
 *
 * - `FIREBASE_PROJECT_ID`, `GA4_PROPERTY_ID`를 적으면 Firebase의 Remote Config와 GA4를 읽어요.
 *   인증은 Google의 기본 사용자 인증 정보(ADC)를 써요. 서비스 계정 키를 `GOOGLE_APPLICATION_CREDENTIALS`에 적거나
 *   `gcloud auth application-default login`으로 로그인해요.
 * - 그 밖의 원격은 `PDD_FLAGS_URL`, `PDD_METRICS_URL`에 적은 다리 서버로 읽어요.
 */
@Module({
  providers: [
    {
      provide: FlagSource,
      inject: [Place],
      useFactory: ({ folder }: Place) => new ChosenFlagSource(() => miseEnv(folder)),
    },
    {
      provide: MetricSource,
      inject: [Place],
      useFactory: ({ folder }: Place) => new ChosenMetricSource(() => miseEnv(folder)),
    },
  ],
  exports: [FlagSource, MetricSource],
})
export class RemoteModule {}

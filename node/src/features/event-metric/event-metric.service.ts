import { Injectable } from '@nestjs/common';
import { Place } from '../../place.js';
import { attempt } from '../../utils/attempt.util.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import type { MetricsResponse } from './interfaces/event-metric-response.interface.js';
import { MetricSource } from './interfaces/metric-source.interface.js';

/** 코드에 있는 이벤트의 지표를 분석 도구에 물어요. 물을 때마다 원격을 읽고 들고 있지 않아요. */
@Injectable()
export class EventMetricService {
  constructor(
    private readonly codeStructureService: CodeStructureService,
    private readonly metricSource: MetricSource,
    private readonly place: Place,
    private readonly featureSwitchService: FeatureSwitchService,
  ) {}

  async read(): Promise<MetricsResponse> {
    const keys = (this.codeStructureService.find()?.events ?? []).map((event) => event.key);
    const off = this.featureSwitchService.blocked('signals', this.place.organization);
    const notes = off ? [off] : [];
    const metrics = off ? undefined : await attempt(notes, '지표를', () => this.metricSource.read(keys));
    return {
      events: keys.map((key) => ({
        key,
        metrics: Object.entries(metrics?.[key] ?? {}).map(([label, value]) => ({ label, value })),
      })),
      notes,
    };
  }
}

import { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import type { EventMetrics } from '../../features/event-metric/interfaces/metric-source.interface.js';
import { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import type { RemoteFlagState } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 원격의 주소와 열쇠는 Mac에 둔 앱 폴더에만 있어서, 이은 Mac이 읽어 줘요. */
export class MacFlagSource extends FlagSource {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  async read(): Promise<Record<string, RemoteFlagState> | undefined> {
    return (await this.mac.call(this.project, 'flags.read', {})) ?? undefined;
  }
}

export class MacMetricSource extends MetricSource {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  async read(keys: string[]): Promise<EventMetrics | undefined> {
    return (await this.mac.call(this.project, 'metrics.read', { keys })) ?? undefined;
  }
}

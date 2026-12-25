import { Module } from '@nestjs/common';
import { Agents } from '../../features/agent/interfaces/agents.interface.js';
import { MetricSource } from '../../features/event-metric/interfaces/metric-source.interface.js';
import { FlagSource } from '../../features/remote-flag/interfaces/flag-source.interface.js';
import { AppHost } from '../../features/release/interfaces/app-host.interface.js';
import { AppStore } from '../../features/release/interfaces/app-store.interface.js';
import { AppWorkspaces } from '../../features/request-build/interfaces/app-workspace.interface.js';
import { Mac } from '../../features/runner/interfaces/mac.interface.js';
import { Place } from '../../place.js';
import { MacAppHost } from './mac-app.host.js';
import { MacAppStore } from './mac-app.store.js';
import { MacAppWorkspaces } from './mac-app.workspace.js';
import { MacFlagSource, MacMetricSource } from './mac-remote.source.js';
import { MacAgents } from './mac.agents.js';

/** 앱의 코드가 있어야 하는 일을 프로젝트에 이은 Mac에 시켜요. */
@Module({
  providers: [
    {
      provide: Agents,
      inject: [Mac, Place],
      useFactory: (mac: Mac, { id }: Place) => new MacAgents(mac, id),
    },
    {
      provide: AppWorkspaces,
      inject: [Mac, Place],
      useFactory: (mac: Mac, { id }: Place) => new MacAppWorkspaces(mac, id),
    },
    {
      provide: FlagSource,
      inject: [Mac, Place],
      useFactory: (mac: Mac, { id }: Place) => new MacFlagSource(mac, id),
    },
    {
      provide: MetricSource,
      inject: [Mac, Place],
      useFactory: (mac: Mac, { id }: Place) => new MacMetricSource(mac, id),
    },
    {
      provide: AppHost,
      inject: [Mac, Place],
      useFactory: (mac: Mac, { id }: Place) => new MacAppHost(mac, id),
    },
    {
      provide: AppStore,
      inject: [Mac, Place],
      useFactory: (mac: Mac, { id }: Place) => new MacAppStore(mac, id),
    },
  ],
  exports: [Agents, AppHost, AppStore, AppWorkspaces, FlagSource, MetricSource],
})
export class MacModule {}

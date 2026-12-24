import { AppHost } from '../../features/release/interfaces/app-host.interface.js';
import type {
  HostKey,
  Inspected,
  Inspecting,
  Serving,
} from '../../features/release/interfaces/app-host.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 토큰이 있는 이은 Mac에서 앱의 서버를 올려요. */
export class MacAppHost extends AppHost {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  async connect(key: HostKey): Promise<void> {
    await this.mac.call(this.project, 'host.connect', key);
  }

  inspect(inspecting: Inspecting, signal: AbortSignal): Promise<Inspected> {
    return this.mac.call(this.project, 'host.inspect', inspecting, { signal });
  }

  serve(serving: Serving, signal: AbortSignal): Promise<string> {
    return this.mac.call(this.project, 'host.serve', serving, { signal });
  }
}

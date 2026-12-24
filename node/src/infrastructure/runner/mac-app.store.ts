import type { StoreApp, StoreVersion } from '../../features/release/entities/release.entity.js';
import { AppStore } from '../../features/release/interfaces/app-store.interface.js';
import type {
  StoreKey,
  Submission,
  Submitted,
  Upload,
} from '../../features/release/interfaces/app-store.interface.js';
import type { Mac } from '../../features/runner/interfaces/mac.interface.js';

/** 열쇠와 Xcode가 있는 이은 Mac에서 App Store Connect를 불러요. */
export class MacAppStore extends AppStore {
  constructor(
    private readonly mac: Mac,
    private readonly project: string,
  ) {
    super();
  }

  async connect(key: StoreKey): Promise<void> {
    await this.mac.call(this.project, 'store.connect', key);
  }

  apps(): Promise<StoreApp[]> {
    return this.mac.call(this.project, 'store.apps', {});
  }

  versions(app: string): Promise<StoreVersion[]> {
    return this.mac.call(this.project, 'store.versions', { app });
  }

  async upload(upload: Upload, signal: AbortSignal): Promise<void> {
    await this.mac.call(this.project, 'store.upload', upload, { signal });
  }

  submit(submission: Submission, signal: AbortSignal): Promise<Submitted> {
    return this.mac.call(this.project, 'store.submit', submission, { signal });
  }
}

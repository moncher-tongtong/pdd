import type { SUBMISSIONS } from '../constants/release.constant.js';
import type { StoreApp, StoreVersion } from '../entities/release.entity.js';

export interface StoreKey {
  issuer: string;
  key: string;
  /** App Store Connect에서 받은 `.p8` 파일의 내용이에요. */
  secret: string;
}

export interface Upload {
  /** App Store Connect의 앱 id예요. */
  app: string;
  commit: string;
  version: string;
  build: string;
  /** 앱이 부를 서버의 주소예요. 앱의 서버를 우리가 올렸을 때만 있어요. */
  server?: string;
}

export interface Submission extends Omit<Upload, 'commit' | 'server'> {
  notes: string;
  exempt: boolean;
}

export type Submitted = (typeof SUBMISSIONS)[number];

/** 프로젝트의 앱을 내놓는 App Store Connect예요. 열쇠는 이은 Mac에만 있어요. */
export abstract class AppStore {
  /** 쓸 수 있는 열쇠인지 보고 Mac에 둬요. */
  abstract connect(key: StoreKey): Promise<void>;
  abstract apps(): Promise<StoreApp[]>;
  abstract versions(app: string): Promise<StoreVersion[]>;
  /** 앱을 빌드해서 올려요. 이미 올린 빌드 번호면 다시 올리지 않아요. */
  abstract upload(upload: Upload, signal: AbortSignal): Promise<void>;
  /** 올린 빌드를 심사에 내요. 이미 낸 것이면 그대로 둬요. */
  abstract submit(submission: Submission, signal: AbortSignal): Promise<Submitted>;
}

import type { Hosting } from '../../../utils/server-plan.util.js';
import type { AppServer, ServerHost } from '../entities/release.entity.js';

export interface HostKey {
  /** Fly.io의 조직을 가리키는 짧은 이름이에요. */
  org: string;
  token: string;
}

export interface Inspecting {
  commit: string;
  /** 견줄 커밋이에요. */
  since?: string;
}

export interface Inspected {
  api: AppServer['api'];
  /** `since` 뒤로 서버의 코드가 바뀌었는지예요. */
  changed: boolean;
  /** 앱의 서버 구성을 적은 파일의 내용이에요. 파일이 없으면 `null`이에요. */
  hosting: string | null;
}

export interface Serving extends ServerHost {
  commit: string;
  hosting: Hosting;
}

/** 프로젝트의 앱이 부르는 서버를 올리는 고객의 클라우드예요. 토큰은 이은 Mac에만 있어요. */
export abstract class AppHost {
  /** 그 조직에 쓸 수 있는 토큰인지 보고 Mac에 둬요. */
  abstract connect(key: HostKey): Promise<void>;
  /** 올리기 전에 그 커밋의 서버를 읽어요. */
  abstract inspect(inspecting: Inspecting, signal: AbortSignal): Promise<Inspected>;
  /** 서버를 띄우고 답하는지까지 본 뒤 그 주소를 돌려줘요. 뜨지 않으면 앞의 서버로 되돌리고 던져요. */
  abstract serve(serving: Serving, signal: AbortSignal): Promise<string>;
}

import type { FeatureRequest, Verdict } from '../entities/feature-request.entity.js';

/**
 * 요청마다 따로 마련한 앱 저장소의 사본에서 일해요.
 *
 * 고쳐서 다시 해 볼 만한 문제는 `problem`으로 돌려주고, 일을 할 수 없었으면 던져요.
 */
export abstract class AppWorkspace {
  /** 사람에게 물어야 이어 갈 수 있으면 `question`을 돌려줘요. */
  abstract implement(request: FeatureRequest, signal: AbortSignal): Promise<{ question?: string }>;
  abstract check(request: FeatureRequest, signal: AbortSignal): Promise<{ problem?: string }>;
  /** 앱을 띄워 규칙마다 확인하고 스크린샷을 남겨요. */
  abstract inspect(
    request: FeatureRequest,
    signal: AbortSignal,
  ): Promise<{ verdicts: Verdict[]; problem?: string }>;
  /** 사본의 제품 정의와 코드 구조예요. */
  abstract survey(
    request: FeatureRequest,
    signal: AbortSignal,
  ): Promise<{ definition: unknown; structure: unknown }>;
  /** 확인한 그대로 main에 넣고 내보내요. 그 사이 main이 바뀌었으면 아무것도 하지 않고 `behind`를 돌려줘요. */
  abstract deploy(request: FeatureRequest, signal: AbortSignal): Promise<{ behind: boolean }>;
  /** 사본을 지워요. */
  abstract close(request: FeatureRequest): Promise<void>;
  /** `rule`은 요청의 `rules`에서 몇 번째인지예요. 아직 찍지 않았으면 없어요. */
  abstract screenshot(id: string, rule: number): Buffer | undefined;
}

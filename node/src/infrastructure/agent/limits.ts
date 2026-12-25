/** 대화의 답이나 정리한 글 하나를 기다리는 시간이에요. */
const ANSWER_MS = 10 * 60_000;

/** 답 하나를 기다릴 만큼 기다렸거나 `signal`이 오면 그만두게 해요. */
export const answering = (signal?: AbortSignal): AbortSignal =>
  AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(ANSWER_MS)]);

/** 고를 수 있는 모델을 기다리는 시간이에요. */
export const LIST_MS = 20_000;

/** 만들기 한 번을 기다리는 시간이에요. */
export const BUILD_MS = 90 * 60_000;

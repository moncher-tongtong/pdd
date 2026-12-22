/** 이벤트 키마다 지표 이름과 값이에요. */
export type EventMetrics = Record<string, Record<string, number>>;

/**
 * 이벤트의 지표를 읽어요. 앱이 쓰는 분석 도구마다 구현을 하나씩 둬요.
 *
 * 이벤트 키마다 지표 이름과 값을 돌려줘요. 어떤 지표를 낼지는 구현이 정해요.
 * 원격을 잇지 않았으면 `undefined`예요.
 */
export abstract class MetricSource {
  abstract read(keys: string[]): Promise<EventMetrics | undefined>;
}

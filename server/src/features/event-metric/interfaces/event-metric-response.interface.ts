/** 코드에 있는 이벤트의 지표를 분석 도구에서 읽은 값이에요. 키는 원격에서 쓰는 키예요. */
export interface MetricsResponse {
  events: { key: string; metrics: { label: string; value: number }[] }[];
  /** 원격을 잇지 않았거나 읽지 못한 까닭이에요. */
  notes: string[];
}

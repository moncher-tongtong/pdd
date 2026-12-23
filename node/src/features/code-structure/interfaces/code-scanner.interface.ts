/** 앱의 코드가 바뀔 때마다 구조를 읽어 서버로 보내는 도구예요. 플랫폼마다 달라요. */
export abstract class CodeScanner {
  /** 멈출 때까지 `server`로 보내요. 멈추면 까닭을 돌려줘요. */
  abstract watch(server: string, signal: AbortSignal): Promise<string>;
}

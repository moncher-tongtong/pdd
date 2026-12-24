import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** 요청을 받지 않는 까닭이에요. 앱이 `message`를 사용자에게 그대로 보여 줘요. */
export class Refusal extends Error {
  readonly status: ContentfulStatusCode;

  constructor(status: ContentfulStatusCode, message: string) {
    super(message);
    this.status = status;
  }
}

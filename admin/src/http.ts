/** 서버가 받지 않은 것이에요. `message`는 서버가 적은 까닭 그대로예요. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** 만든 API 코드가 돌려주는 오류의 타입으로 써요. */
export type ErrorType<_Body> = Error;

/** 만든 API 코드가 서버를 부를 때 지나는 길이에요. */
export async function http<Data>(url: string, init?: RequestInit): Promise<Data> {
  const response = await fetch(url, init).catch(unreached);
  if (response.status === 204) return undefined as Data;
  const body: unknown = await response.json().catch(unreached);
  if (response.ok) return body as Data;
  const { message } = body as { message: string | string[] };
  throw new Refusal(response.status, [message].flat().join('\n'));
}

/** 서버가 꺼져 있으면 앞에 선 프록시가 JSON이 아닌 것으로 답하기도 해요. */
function unreached(): never {
  throw new Error('서버에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.');
}

import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/core/database.ts';

export interface Answer {
  status: number;
  body: unknown;
}

type Call = (method: string, path: string, body?: unknown) => Promise<Answer>;

/**
 * 메모리 데이터베이스로 서버를 띄우고 HTTP로 불러요. `clock.now`를 바꾸면 서버의 시각이 바뀌어요.
 * 처음 시각은 한국 날짜로 1월 1일이고 UTC 날짜로는 아직 12월 31일이에요. 두 날짜를 헷갈리면 테스트가 떨어져요.
 */
export function started(clock = { now: new Date('2027-01-01T03:00:00+09:00') }): Call {
  const app = createApp({
    database: openDatabase(':memory:'),
    now: () => clock.now,
  });
  return async (method, path, body) => {
    const response = await app.request(path, {
      method,
      ...(body !== undefined && {
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      }),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : undefined,
    };
  };
}

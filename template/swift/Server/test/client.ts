import type { Pool } from 'pg';
import { createApp } from '../src/app.ts';
import { connect, migrate } from '../src/core/database.ts';
import { startPostgres } from './postgres.ts';

export interface Answer {
  status: number;
  body: unknown;
}

interface Call {
  (method: string, path: string, body?: unknown): Promise<Answer>;
  /** `live`로 답하는 요청에 이어요. */
  live: (path: string) => Promise<Feed>;
}

/** 서버가 이어서 보내는 것이에요. */
export interface Feed {
  /** 다음에 보낸 것이에요. 아직 없으면 보낼 때까지 기다려요. */
  next: () => Promise<unknown>;
  close: () => Promise<void>;
}

export function feed({ body }: Response): Feed {
  const reader = body?.pipeThrough(new TextDecoderStream()).getReader();
  let unread = '';
  const next = async (): Promise<unknown> => {
    const [, json, rest] = /^data: ([^\n]*)\n\n([^]*)/m.exec(unread) ?? [];
    if (json !== undefined && rest !== undefined) {
      unread = rest;
      return JSON.parse(json);
    }
    const { value } = (await reader?.read()) ?? {};
    if (value === undefined) throw new Error('서버가 끊었어요.');
    unread += value;
    return next();
  };
  return { next, close: async () => reader?.cancel() };
}

/** 테스트 파일 하나가 함께 쓰는 Postgres예요. 띄우는 데 0.5초쯤 걸려서 테스트마다 비워 써요. */
let postgres: Promise<Pool> | undefined;

/** 테이블만 있고 데이터는 없는 데이터베이스예요. 앞에서 받은 것도 함께 비워져요. */
export async function emptied(): Promise<Pool> {
  postgres ??= startPostgres().then(connect);
  const database = await postgres;
  await database.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate(database);
  return database;
}

let latest = 0;

/**
 * 빈 데이터베이스로 서버를 띄우고 HTTP로 불러요. `clock.now`를 바꾸면 서버의 시각이 바뀌어요.
 * 처음 시각은 한국 날짜로 1월 1일이고 UTC 날짜로는 아직 12월 31일이에요. 두 날짜를 헷갈리면 테스트가 떨어져요.
 */
export function started(clock = { now: new Date('2027-01-01T03:00:00+09:00') }): Call {
  latest += 1;
  const own = latest;
  let app: Promise<ReturnType<typeof createApp>> | undefined;
  const send = async (path: string, init?: RequestInit): Promise<Response> => {
    if (own !== latest)
      throw new Error('뒤에 띄운 서버가 데이터를 비웠어요. 서버는 하나만 띄워요.');
    app ??= emptied().then((database) => createApp({ database, now: () => clock.now }));
    const server = await app;
    return server.request(path, init);
  };
  const call = async (method: string, path: string, body?: unknown): Promise<Answer> => {
    const response = await send(path, {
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
  return Object.assign(call, { live: async (path: string) => feed(await send(path)) });
}

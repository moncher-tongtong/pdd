import type { z } from '@hono/zod-openapi';
import { setTimeout as rest } from 'node:timers/promises';
import type { liveJson } from './routes.ts';

/** 바뀐 것을 이만큼 안에 알아차려요. 서버가 여러 대여도 되게, 서로 알리지 않고 저장한 것을 다시 읽어요. */
const PERIOD_MS = 1_000;

/** 받는 쪽은 1분 동안 아무것도 오지 않으면 끊어진 것으로 봐요. */
const PULSE_MS = 20_000;

/** 이을 때 지금의 것을 먼저 보내고, 이어진 동안 `read`가 읽은 것이 달라질 때마다 다시 보내요. */
export async function live<Schema extends z.ZodType>(
  _route: { responses: { 200: ReturnType<typeof liveJson<Schema>> } },
  read: () => Promise<z.infer<Schema>>,
): Promise<Response> {
  // 거절할 요청은 이어서 보내기 전에 보통 답으로 거절하게, 먼저 읽어 봐요.
  let last = JSON.stringify(await read());
  const left = new AbortController();
  const body = new ReadableStream<string>({
    start: (controller) => controller.enqueue(`data: ${last}\n\n`),
    async pull(controller) {
      const until = performance.now() + PULSE_MS;
      let now = last;
      while (now === last && performance.now() < until) {
        await rest(PERIOD_MS, undefined, { signal: left.signal });
        now = JSON.stringify(await read());
      }
      controller.enqueue(now === last ? ':\n\n' : `data: ${now}\n\n`);
      last = now;
    },
    cancel: () => left.abort(),
  });
  return new Response(body.pipeThrough(new TextEncoderStream()), {
    headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' },
  });
}

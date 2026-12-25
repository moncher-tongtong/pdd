import { serve } from '@hono/node-server';
import { z } from '@hono/zod-openapi';
import type { ServerType } from '@hono/node-server';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { feed } from '../../test/client.ts';
import { live } from './live.ts';
import { liveJson, routes } from './routes.ts';

describe('LiveServerTests', () => {
  let count: string | undefined;
  let reads: number;
  let server: ServerType;
  let address: string;

  beforeEach(async () => {
    count = '하나';
    reads = 0;
    const read = async (): Promise<string> => {
      reads += 1;
      if (count === undefined) throw new Error('없어요.');
      return count;
    };
    const route = { responses: { 200: liveJson(z.string(), '세는 것이에요.') } };
    const app = routes().get('/count', () => live(route, read));
    app.onError((_, context) => context.json({}, 404));
    await new Promise<void>((resolve) => {
      server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 }, () => resolve());
    });
    address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/count`;
  });

  afterEach(() => server.close());

  it('이으면 지금의 것을 먼저 보내고, 달라졌을 때만 다시 보내요', async () => {
    const counts = feed(await fetch(address));
    expect(await counts.next()).toBe('하나');
    await expect.poll(() => reads, { timeout: 3_000 }).toBe(3);
    count = '둘\u2028셋';
    expect(await counts.next()).toBe('둘\u2028셋');
    await counts.close();
  });

  it('보던 것이 없어지면 끊고, 다시 이으면 거절해요', async () => {
    const counts = feed(await fetch(address));
    await counts.next();
    count = undefined;
    await expect(counts.next()).rejects.toThrow('terminated');
    expect((await fetch(address)).status).toBe(404);
  });

  it('받는 쪽이 나가면 더 읽지 않아요', async () => {
    const counts = feed(await fetch(address));
    await counts.next();
    await counts.close();
    const newReads = async (): Promise<number> => {
      const before = reads;
      await new Promise((resolve) => setTimeout(resolve, 1_200));
      return reads - before;
    };
    await expect.poll(newReads, { timeout: 4_000 }).toBe(0);
  });
});

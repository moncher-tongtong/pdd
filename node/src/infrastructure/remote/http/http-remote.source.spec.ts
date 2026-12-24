import { createServer } from 'node:http';
import type { AddressInfo, Server } from 'node:net';
import { HttpFlagSource, HttpMetricSource } from './http-remote.source.js';

describe('다리 서버', () => {
  let server: Server;
  let base: string;
  const asked: string[] = [];

  beforeAll(async () => {
    server = createServer((request, response) => {
      asked.push(request.url!);
      const url = new URL(request.url!, 'http://x');
      if (url.pathname === '/broken') {
        response.writeHead(503).end(JSON.stringify({ message: '권한이 없어요' }));
        return;
      }
      const events = (url.searchParams.get('events') ?? '').split(',');
      const body =
        url.pathname === '/flags'
          ? { flags: { hello: 'on' } }
          : { events: Object.fromEntries(events.map((key) => [key, { count: 3 }])) };
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
  });

  it('주소가 없으면 잇지 않은 거예요', async () => {
    expect(await new HttpFlagSource().read()).toBeUndefined();
    expect(await new HttpMetricSource().read(['a'])).toBeUndefined();
  });

  it('플래그는 주소를 그대로 읽어요', async () => {
    expect(await new HttpFlagSource(`${base}/flags`).read()).toEqual({ hello: 'on' });
  });

  it('지표는 이벤트 키를 쿼리로 넘겨 읽어요', async () => {
    expect(await new HttpMetricSource(`${base}/metrics?app=ios`).read(['a', 'b'])).toEqual({
      a: { count: 3 },
      b: { count: 3 },
    });
    expect(asked.at(-1)).toBe('/metrics?app=ios&events=a%2Cb');
  });

  it('다리 서버가 실패하면 상태 코드와 까닭을 담아 던져요', async () => {
    await expect(new HttpFlagSource(`${base}/broken`).read()).rejects.toThrow(
      '503 응답을 받았어요: 권한이 없어요',
    );
  });
});

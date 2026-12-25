import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import { MiseCodeScanner } from '../infrastructure/workspace/mise-code-scanner.js';
import { isAccepted, rest, sentence, whyFailed } from './server-link.js';
import type { Answered } from './server-link.js';

/** 멈춘 스캐너를 다시 띄우거나, 보내지 못한 스캐너가 다시 보내기 전에 쉬는 시간이에요. */
const RETRY_MS = 10_000;

/**
 * 폴더마다 앱의 스캐너를 띄우고, 스캐너가 읽은 것을 서버에 넘겨요.
 *
 * 스캐너는 로그인할 줄 몰라서 이 컴퓨터의 주소로 보내게 해요. 웹사이트나 다른 프로그램이 넣지 못하게 주소에 열쇠를 넣어요.
 */
export class Relay {
  private readonly key = randomBytes(16).toString('hex');
  private readonly server = createServer((request, response) => void this.answer(request, response));
  private readonly listening = once(this.server.listen(0, '127.0.0.1'), 'listening');
  /** 스캐너가 멈췄거나 서버가 맵을 받지 않은 까닭이에요. 서버가 구조를 받으면 없어져요. */
  private readonly problems = new Map<string, string>();

  constructor(
    private readonly forward: (path: string, body: Buffer, signal: AbortSignal) => Promise<Answered>,
    private readonly onProblem: () => void,
  ) {}

  problem(project: string): string | undefined {
    return this.problems.get(project);
  }

  /** `signal`이 올 때까지 스캐너를 띄워 두고, 멈추면 다시 띄워요. */
  async watch(project: string, folder: string, signal: AbortSignal): Promise<void> {
    await this.listening;
    const { port } = this.server.address() as AddressInfo;
    const scanner = new MiseCodeScanner(folder);
    while (!signal.aborted) {
      const why = await scanner.watch(`http://127.0.0.1:${port}/${this.key}/${project}`, signal);
      if (signal.aborted) break;
      this.tell(project, `앱 코드 분석이 멈춰서 기능 맵을 업데이트하지 못하고 있어요. ${why}`);
      await rest(RETRY_MS, signal);
    }
    this.problems.delete(project);
  }

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const [, key, project, part] =
      /^\/([^/]+)\/([^/]+)\/api\/(definition|structure)$/.exec(request.url ?? '') ?? [];
    if (request.method !== 'PUT' || key !== this.key) {
      response.writeHead(404).end();
      return;
    }
    const left = new AbortController();
    response.once('close', () => left.abort());
    const answered = await this.passOn(`/runner/projects/${project}/${part}`, request, left.signal);
    if (!isAccepted(answered)) {
      const why = `기능 맵을 서버에 보내지 못했어요. ${sentence(answered)}`;
      console.error(why);
      // 끊긴 연결과 풀린 로그인, 오래된 Nod는 맵만의 문제가 아니라서 러너가 따로 알려요.
      if (answered.status < 500 && ![401, 426].includes(answered.status)) this.tell(project, why);
      // 스캐너는 받지 않으면 0.5초마다 코드를 모두 다시 읽어 보내요. 서버가 꺼져 있는 동안 그러지 않게 붙잡아 둬요.
      await rest(RETRY_MS, left.signal);
    } else if (part === 'structure') this.tell(project, undefined);
    response.writeHead(answered.status).end(answered.body);
  }

  private async passOn(path: string, request: IncomingMessage, signal: AbortSignal): Promise<Answered> {
    try {
      return await this.forward(path, await buffer(request), signal);
    } catch (error) {
      return { status: 502, body: JSON.stringify({ message: whyFailed(error as Error) }) };
    }
  }

  private tell(project: string, problem: string | undefined): void {
    if (this.problems.get(project) === problem) return;
    if (problem) this.problems.set(project, problem);
    else this.problems.delete(project);
    this.onProblem();
  }
}

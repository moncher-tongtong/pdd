import { type ChildProcess, spawn } from 'node:child_process';
import http from 'node:http';
import { type AddressInfo, connect, type Socket } from 'node:net';

/** 앱이 서버에 보낸 요청이에요. 아직 답하지 않았거나 끊겼으면 `status`가 없어요. */
export interface Sent {
  method: string;
  path: string;
  status?: number;
}

const HOST = '127.0.0.1';
const START_LIMIT_MS = 20_000;

/** 진짜 서버예요. 앱은 사이에 둔 `door`로만 서버에 닿아서, 앱의 연결만 끊거나 앱이 보낸 것만 셀 수 있어요. */
export class Backend {
  /** 이번 시나리오에서 앱이 보낸 요청이에요. */
  sent: Sent[] = [];
  /** 이번 시나리오에서 서버가 오류로 남긴 글이에요. */
  complaints = '';
  /** 연결을 끊었는데 앱이 한 번도 겪지 않았어요. */
  isCutUnnoticed = false;
  private isOn = true;
  private server?: ChildProcess;
  private port = 0;
  /** 아직 답이 끝나지 않은 요청의 수예요. 이어서 흘려보내는 답은 이어진 동안 내내 여기에 들어요. */
  private underway = 0;
  private readonly sockets = new Set<Socket>();
  private readonly door = http.createServer((request, response) => this.pass(request, response));
  /** 앱이 보낸 머리글이에요. 이름마다 마지막 것만 남겨서, 사용자를 알리지 않는 이미지 요청이 섞여도 사라지지 않아요. */
  private worn: http.IncomingHttpHeaders = {};
  private readonly userDoor = http.createServer((request, response) => {
    // 쿠키는 포트를 가리지 않아서, 시험이 다른 사람으로 받은 쿠키가 여기에도 붙어 와요.
    delete request.headers.cookie;
    if (!Object.keys(this.worn).length) {
      const message =
        '앱이 아직 서버를 부르지 않아서 누구인지 몰라요. 서버에서 받은 것이 화면에 보인 다음에 불러요.';
      response.writeHead(409, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
      return;
    }
    this.forward(request, response, { ...this.worn, ...request.headers });
  });

  constructor(private readonly folder: string) {
    this.door.on('connection', (socket: Socket) => this.watch(socket));
    this.door.on('upgrade', (request: http.IncomingMessage, socket: Socket, head: Buffer) =>
      this.bridge(request, socket, head),
    );
  }

  /** 시험이 다른 사람인 척 부를 주소예요. 앱의 연결을 끊어도 닿아요. */
  get address(): string {
    return `http://${HOST}:${this.port}`;
  }

  /** 띄운 서버가 스스로 꺼졌어요. */
  get hasDied(): boolean {
    const { exitCode = null, signalCode = null } = this.server ?? {};
    return exitCode !== null || signalCode !== null;
  }

  get doorAddress(): string {
    return `http://${HOST}:${(this.door.address() as AddressInfo).port}`;
  }

  /** 시험이 앱과 같은 사람으로 부를 주소예요. 앱의 연결을 끊어도 닿고, 앱이 보낸 것으로 세지 않아요. */
  get userAddress(): string {
    return `http://${HOST}:${(this.userDoor.address() as AddressInfo).port}`;
  }

  async open(): Promise<void> {
    for (const door of [this.door, this.userDoor])
      await new Promise<void>((resolve) => door.listen(0, HOST, resolve));
  }

  /** 서버를 빈 데이터로 새로 띄우고 지금까지 센 것을 지워요. */
  async restart(): Promise<void> {
    this.stop();
    this.sent = [];
    this.worn = {};
    this.complaints = '';
    this.isCutUnnoticed = false;
    this.isOn = true;
    const server = spawn(process.execPath, ['test/serve.ts'], {
      cwd: this.folder,
      // 모든 주소에서 들으면 다른 프로그램이 이미 듣는 포트를 받기도 하고, 그러면 앱의 요청이 그 프로그램으로 가요.
      env: { ...process.env, LISTEN_HOST: HOST, PORT: '0', DATABASE_FOLDER: 'memory://' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.server = server;
    server.stderr.on('data', (chunk: Buffer) => (this.complaints += chunk.toString()));
    this.port = await new Promise((resolve, reject) => {
      const fail = (): void =>
        reject(new Error(`서버가 \`http://${HOST}:<포트>\`를 적으며 뜨지 않았어요.\n${this.complaints}`));
      setTimeout(fail, START_LIMIT_MS).unref();
      server.once('exit', fail);
      server.stdout.on('data', (chunk: Buffer) => {
        const [, port] = /127\.0\.0\.1:(\d+)/.exec(chunk.toString()) ?? [];
        if (port) resolve(Number(port));
      });
    });
  }

  /** 앱이 서버에 닿지 못하게 끊거나 다시 이어요. */
  connect(isOn: boolean): void {
    this.isOn = isOn;
    if (isOn) return;
    this.isCutUnnoticed = !this.underway;
    for (const socket of this.sockets) socket.destroy();
  }

  close(): void {
    this.stop();
    this.door.close();
    this.userDoor.close();
    this.userDoor.closeAllConnections();
  }

  private stop(): void {
    this.server?.kill();
    for (const socket of this.sockets) socket.destroy();
  }

  private watch(socket: Socket): void {
    this.sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.once('close', () => this.sockets.delete(socket));
  }

  private pass(request: http.IncomingMessage, response: http.ServerResponse): void {
    const sent = this.record(request, response);
    if (!sent) return;
    // 본문, 캐시, 받을 범위를 알리는 머리글은 그 요청에만 맞아요.
    const worn = Object.entries(request.headers).filter(
      ([name]) => !/^(content-|transfer-|if-|range$)/.test(name),
    );
    Object.assign(this.worn, Object.fromEntries(worn));
    this.forward(request, response, request.headers, sent);
  }

  private forward(
    request: http.IncomingMessage,
    response: http.ServerResponse,
    headers: http.IncomingHttpHeaders,
    sent?: Sent,
  ): void {
    const { method, url: path } = request;
    const onward = http.request({ host: HOST, port: this.port, method, path, headers }, (answer) => {
      if (sent) sent.status = answer.statusCode;
      else delete answer.headers['set-cookie'];
      response.writeHead(answer.statusCode!, answer.headers);
      // 이어서 흘려보내는 답은 머리말을 먼저 보내야 앱이 이어진 것을 알아요.
      response.flushHeaders();
      answer.pipe(response);
      answer.on('error', () => response.destroy());
    });
    onward.on('error', () => response.destroy());
    response.on('close', () => {
      onward.destroy();
      // 서버가 큰 본문을 다 읽지 않고 거절하면, 앱이 보내던 나머지를 흘려버려야 다음 요청이 막히지 않아요.
      request.unpipe().resume();
    });
    request.pipe(onward);
  }

  /** WebSocket처럼 HTTP를 벗어나는 연결은 오가는 바이트를 그대로 이어요. */
  private bridge(request: http.IncomingMessage, socket: Socket, head: Buffer): void {
    const sent = this.record(request, socket);
    if (!sent) return;
    const onward = connect(this.port, HOST, () => {
      const headers = request.rawHeaders.flatMap((name, index, all) =>
        index % 2 ? [] : [`${name}: ${all[index + 1]}`],
      );
      onward.write([`GET ${request.url} HTTP/1.1`, ...headers, '', ''].join('\r\n'));
      onward.write(head);
      socket.pipe(onward).pipe(socket);
    });
    onward.once('data', (chunk: Buffer) => (sent.status = Number(chunk.toString('latin1', 9, 12))));
    onward.on('error', () => socket.destroy());
    socket.once('close', () => onward.destroy());
  }

  private record(
    { method, url, socket }: http.IncomingMessage,
    answer: http.ServerResponse | Socket,
  ): Sent | undefined {
    if (!this.isOn) {
      this.isCutUnnoticed = false;
      socket.destroy();
      return undefined;
    }
    const sent: Sent = { method: method!, path: url!.split('?')[0] };
    this.sent.push(sent);
    this.underway += 1;
    answer.once('close', () => (this.underway -= 1));
    return sent;
  }
}

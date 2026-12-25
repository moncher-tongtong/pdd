import { spawn } from 'node:child_process';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { parseArgs } from 'node:util';
import { Backend, type Sent } from './qa-backend.js';
import { QaCoverage } from './qa-coverage.js';
import { QaPhone } from './qa-phone.js';
import { unsent } from './qa-unsent.js';
import { usage } from './usage.js';

/** 시험이 Mac에 시키는 일이에요. 앱의 `QA/Sources/Mac.swift`가 불러요. */
interface Asked {
  '/fresh': { simulator: string; bundle: string };
  '/reinstall': object;
  '/push': { payload: unknown };
  '/face': { isRight: boolean };
  '/network': { isOn: boolean };
  '/crash': object;
  '/story': object;
  '/finish': object;
}

const RECENT = 12;

export async function qa(args: string[]): Promise<number> {
  const split = args.indexOf('--');
  const [program, ...rest] = split < 0 ? [] : args.slice(split + 1);
  const { values, positionals } = parseArgs({
    args: args.slice(0, Math.max(split, 0)),
    allowPositionals: true,
    options: {
      server: { type: 'string' },
      'derived-data': { type: 'string' },
      api: { type: 'string' },
    },
  });
  const { server, 'derived-data': derivedData, api } = values;
  if (!program || !server || !derivedData) return usage();

  const session = new Session(new Backend(server), derivedData);
  const coverage = new QaCoverage(derivedData);
  const child = spawn(program, rest, {
    // 결과를 간추리는 도구에 시험 명령의 말만 넘기고, 여기서 하는 말은 표준 오류로 따로 보여요.
    stdio: ['inherit', 'inherit', 1],
    // xcodebuild는 `TEST_RUNNER_`를 떼고 시험에 넘겨요.
    env: { ...process.env, TEST_RUNNER_QA_HOST: await session.open() },
  });
  // 멈추라는 신호를 받으면 시험 명령만 끝내고, 고친 것을 되돌린 다음에 꺼져요. xcodebuild는 Ctrl-C를 받으면 1분 가까이 더 돌아요.
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
  const code = await new Promise<number>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => resolve(code ?? 1));
  }).finally(() => session.close());
  coverage.merge();
  if (code !== 0) return code;
  if (!session.checked.length) {
    console.error('돌린 시나리오가 없어요. `--only`에 적은 이름이 `QA/Sources`에 있는지 봐요.');
    return 1;
  }
  if (session.unchecked) {
    console.error(
      `마지막 확인을 거치지 않은 시나리오가 ${session.unchecked}개예요. \`tearDown\`을 고쳐 썼으면 그 안에서 \`super.tearDown()\`을 부르고, 건너뛰는 시나리오는 두지 않아요.`,
    );
    return 1;
  }
  if (!api) return 0;

  const missing = unsent(api, positionals, session.answered);
  if (!missing.length) return 0;
  console.error(
    `앱은 부르지만 시나리오에서 진짜 서버의 답을 받아 본 적이 없는 요청 ${missing.length}개예요. 그 요청을 겪는 시나리오를 \`QA/Sources\`에 써요.`,
  );
  for (const request of missing) console.error(`  ${request}`);
  return 1;
}

/** 시험 명령이 도는 동안 시험이 시키는 일을 해요. */
class Session {
  /** 앱이 보내서 진짜 서버가 제대로 답한 요청이에요. */
  readonly answered: Sent[] = [];
  /** 시작한 시나리오마다 `/finish`로 마지막 확인을 거쳤는지예요. */
  readonly checked: boolean[] = [];
  private phone?: QaPhone;
  /** 앱을 새로 깔거나 서버를 새로 띄우는 일이에요. */
  private starting: Promise<unknown> = Promise.resolve();
  private readonly answers: { [Path in keyof Asked]: (asked: Asked[Path]) => Promise<unknown> } = {
    '/fresh': (asked) => (this.starting = this.fresh(asked)),
    '/reinstall': () => (this.starting = this.phone!.reinstall()),
    '/push': async ({ payload }) => this.phone!.push(payload),
    '/face': async ({ isRight }) => this.phone!.showFace(isRight),
    '/network': async ({ isOn }) => this.backend.connect(isOn),
    '/crash': async () => ({ text: await this.phone!.crash() }),
    '/story': async () => ({ text: story(this.backend) }),
    '/finish': async () => {
      this.checked[this.checked.length - 1] = true;
      this.answered.push(...this.backend.sent.filter(({ status = 0 }) => status >= 200 && status < 400));
      return { problem: problem(this.backend) };
    },
  };
  private readonly control = http.createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const asked = JSON.parse(Buffer.concat(chunks).toString()) as never;
      this.answers[request.url as keyof Asked](asked).then(
        (answer) => response.end(JSON.stringify(answer ?? {})),
        (error: Error) => {
          response.statusCode = 500;
          response.end(JSON.stringify({ problem: error.message }));
        },
      );
    });
  });

  constructor(
    private readonly backend: Backend,
    private readonly derivedData: string,
  ) {}

  get unchecked(): number {
    return this.checked.filter((isChecked) => !isChecked).length;
  }

  /** 시험이 부를 주소를 돌려줘요. */
  async open(): Promise<string> {
    await this.backend.open();
    await new Promise<void>((resolve) => this.control.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.control.address() as AddressInfo).port}`;
  }

  async close(): Promise<void> {
    this.control.close();
    this.control.closeAllConnections();
    // 새로 시작하는 도중에 끊겼으면 다 뜬 다음에 꺼요. 뜨지 못했어도 되돌리는 일은 해요.
    await this.starting.catch(() => {});
    this.backend.close();
    await this.phone?.restore();
  }

  private async fresh({
    simulator,
    bundle,
  }: Asked['/fresh']): Promise<{ server: string; serverAsUser: string }> {
    this.phone ??= await QaPhone.found(simulator, bundle, this.derivedData, this.backend.doorAddress);
    await Promise.all([this.phone.reset(), this.backend.restart()]);
    this.checked.push(false);
    return { server: this.backend.address, serverAsUser: this.backend.userAddress };
  }
}

/** 시험이 떨어졌을 때 함께 보여 줄, 앱이 서버와 주고받은 것이에요. */
function story({ sent, complaints, hasDied }: Backend): string {
  const lines = sent
    .slice(-RECENT)
    .map(({ method, path, status }) => `${method} ${path} ${status ?? '답 없음'}`);
  return [
    lines.join(', ') || '없음',
    ...(hasDied ? ['서버가 꺼졌어요.'] : []),
    ...(complaints ? [`서버의 오류: ${complaints}`] : []),
  ].join('\n');
}

function problem(backend: Backend): string | undefined {
  const broken = backend.sent.find(({ status = 0 }) => status >= 500);
  if (broken)
    return `서버가 ${broken.method} ${broken.path}에 ${broken.status} 코드로 답했어요.\n${backend.complaints}`;
  if (backend.hasDied) return `서버가 꺼졌어요.\n${backend.complaints}`;
  if (backend.isCutUnnoticed)
    return '연결을 끊은 동안 앱이 서버를 부르지 않았어요. 끊긴 것을 겪게 `reconnect`하기 전에 서버를 부르는 일을 시켜요.';
  return undefined;
}

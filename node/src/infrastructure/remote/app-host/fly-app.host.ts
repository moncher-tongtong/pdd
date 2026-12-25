import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as rest } from 'node:timers/promises';
import { AppHost } from '../../../features/release/interfaces/app-host.interface.js';
import type {
  HostKey,
  Inspected,
  Inspecting,
  Serving,
} from '../../../features/release/interfaces/app-host.interface.js';
import { SERVER_PLAN_FILE } from '../../../features/request-build/interfaces/app-workspace.interface.js';
import { must, run, step } from '../../workspace/command.js';
import { openRelease } from '../../workspace/reading-copy.js';
import { KeyFolder } from '../key.folder.js';
import { isOutdated, keepOut } from '../last-out.js';
import { FlyApi } from './fly.api.js';

const FLY = 'https://api.machines.dev';
const siteOf = (app: string): string => `https://${app}.fly.dev`;

const TOKEN = 'fly-token';
const NO_TOKEN = '연결한 Mac에 Fly.io 토큰이 없어요. 설정의 배포에서 Fly.io를 다시 연결해 주세요.';

/** 이 Mac에 깔린 것이 무엇이든 확인한 버전만 써요. */
const FLYCTL = ['mise', 'exec', 'flyctl@0.5.41', '--', 'flyctl'];

/** 앱의 검사(`mise run lint`)가 앞서 배포한 규격과 견주려고 읽는 자리예요. */
const SERVED_REF = 'refs/nod/server-api';

/** 그 앱의 서버로 마지막에 올린 커밋이에요. */
const outRef = (app: string): string => `refs/nod/served/${app}`;

/** 앱의 서버가 Postgres의 주소를 읽는 자리예요. */
const DATABASE = 'DATABASE_URL';
const POSTGRES_MS = 15 * 60_000;

const WAKE_MS = 3 * 60_000;
const ASK_MS = 3000;

/** Fly.io에 앱의 서버를 올려요. 이미지는 Fly.io에서 빌드해서 이 Mac에 Docker가 없어도 돼요. */
export class FlyAppHost extends AppHost {
  private readonly keys: KeyFolder;

  /** `app`은 앱 저장소, `copy`는 배포할 커밋을 여는 사본, `keys`는 토큰을 두는 폴더예요. */
  constructor(
    private readonly app: string,
    private readonly copy: string,
    keys: string,
    private readonly url = FLY,
    private readonly site = siteOf,
    private readonly wakeMs = WAKE_MS,
    private readonly askMs = ASK_MS,
  ) {
    super();
    this.keys = new KeyFolder(keys, NO_TOKEN);
  }

  async connect({ org, token }: HostKey): Promise<void> {
    await new FlyApi(token, this.url).checkOrg(org);
    this.keys.keep(TOKEN, token);
  }

  async inspect({ commit, since }: Inspecting, signal: AbortSignal): Promise<Inspected> {
    await openRelease(this.app, this.copy, commit, signal);
    const same = ['git', 'diff', '--quiet', since ?? commit, commit, '--', 'Server'];
    const changed = !since || !(await run(same, this.app, signal)).ok;
    const file = join(this.copy, SERVER_PLAN_FILE);
    const hosting = existsSync(file) ? readFileSync(file, 'utf8') : null;
    return { api: JSON.parse(await this.readApi(signal)) as Inspected['api'], changed, hosting };
  }

  /** 더 나중 것이 떠 있으면 이 커밋도 들어 있어서, 되돌리지 않고 그대로 둬요. */
  async serve({ org, app, commit, hosting }: Serving, signal: AbortSignal): Promise<string> {
    if (await isOutdated(this.app, outRef(app), commit, signal)) return this.site(app);
    const fly = new FlyApi(this.keys.read(TOKEN), this.url);
    await openRelease(this.app, this.copy, commit, signal);
    this.checkPostgres();
    await fly.ensureApp(app, org);
    const postgres = await fly.findPostgres(app, org);
    if (postgres && hosting.smaller.includes(postgres.plan))
      throw new Error(
        `지금 쓰는 Postgres의 요금제가 확정한 서버 구성보다 낮아요. Fly.io 대시보드에서 요금제를 ${hosting.postgres} 이상으로 올린 뒤 다시 배포해 주세요.`,
      );
    if (!(await fly.hasSecret(app, DATABASE))) {
      const { id } = postgres ?? (await fly.createPostgres(app, org, hosting.postgres));
      await this.attachPostgres(fly, id, app, signal);
    }
    const [last] = await fly.images(app);
    await this.writeRecipe(app, hosting, signal);
    try {
      await this.deploy([], signal);
      if ((await fly.images(app)).length !== hosting.machines)
        await this.scale(app, hosting.machines, signal);
      await this.wake(app, signal);
    } catch (error) {
      signal.throwIfAborted();
      const why = `${(error as Error).message}\n${await this.logs(app, signal)}`;
      const isReplaced = last !== undefined && (await fly.images(app))[0] !== last;
      if (isReplaced) await this.deploy(['--image', last], signal);
      throw new Error(isReplaced ? `${why}\n이전 버전의 서버로 되돌렸어요.` : why, { cause: error });
    }
    await keepOut(this.app, outRef(app), commit, signal);
    await this.keepApi(signal);
    return this.site(app);
  }

  /** 새 서버가 뜰 때마다 디스크를 비워서, 파일에 저장하는 서버를 올리면 데이터가 사라져요. */
  private checkPostgres(): void {
    const { dependencies } = JSON.parse(readFileSync(join(this.copy, 'Server/package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    if (!dependencies.pg)
      throw new Error(
        '이 앱의 서버는 데이터를 SQLite 파일에 저장해서 배포하면 데이터가 사라져요. PDD 저장소의 README에 있는 ‘앱의 서버를 Postgres로 옮기기’를 따라 고친 뒤 다시 배포해 주세요.',
      );
  }

  /** 주소에는 암호가 들어 있어서 까닭으로 보여 줄 출력에 남기지 않아요. */
  private async attachPostgres(fly: FlyApi, id: string, app: string, signal: AbortSignal): Promise<void> {
    await this.ready(fly, id, signal);
    const attach = ['mpg', 'attach', id, '--app', app, '--variable-name', DATABASE];
    await step(
      '앱의 서버에 Postgres를 연결하지 못했어요.',
      [...this.flyctl(), ...attach, '--hide-connection-string'],
      this.copy,
      signal,
    );
  }

  private async ready(fly: FlyApi, id: string, signal: AbortSignal): Promise<void> {
    const until = Date.now() + POSTGRES_MS;
    for (;;) {
      const { status } = await fly.postgres(id);
      if (status === 'ready') return;
      if (status === 'failed' || status === 'error')
        throw new Error(
          'Fly.io가 Postgres를 만들다 실패했어요. Fly.io 대시보드에서 실패한 이 앱의 Postgres를 지운 뒤 다시 배포해 주세요.',
        );
      if (Date.now() > until) throw new Error('Fly.io가 Postgres를 15분 안에 만들지 못했어요.');
      await rest(this.askMs, undefined, { signal });
    }
  }

  private async readApi(signal: AbortSignal): Promise<string> {
    await step('서버의 패키지를 설치하지 못했어요.', ['mise', 'run', 'packages'], this.copy, signal);
    const read = ['mise', 'exec', '--', 'node', 'src/openapi.ts'];
    return must(read, join(this.copy, 'Server'), signal);
  }

  private async writeRecipe(app: string, hosting: Serving['hosting'], signal: AbortSignal): Promise<void> {
    const node = (await must(['mise', 'exec', '--', 'node', '--version'], this.copy, signal)).trim();
    mkdirSync(this.recipe(''), { recursive: true });
    writeFileSync(this.recipe('fly.toml'), config(app, hosting));
    writeFileSync(this.recipe('Dockerfile'), dockerfile(node.slice(1)));
    writeFileSync(this.recipe('dockerignore'), 'node_modules\ntest\n**/*.spec.ts\n');
  }

  /** 인자는 이 컴퓨터의 다른 프로그램도 볼 수 있어서 토큰은 환경 변수로 넘겨요. */
  private flyctl(): string[] {
    const withToken = 'FLY_ACCESS_TOKEN=$(cat "$0") FLY_NO_UPDATE_CHECK=1 NO_COLOR=1 exec "$@"';
    return ['sh', '-c', withToken, this.keys.path(TOKEN), ...FLYCTL];
  }

  private recipe(file: string): string {
    return join(this.copy, '.build/server', file);
  }

  private async deploy(image: string[], signal: AbortSignal): Promise<void> {
    const recipe = ['--config', this.recipe('fly.toml'), '--dockerfile', this.recipe('Dockerfile')];
    const deploy = [
      ...this.flyctl(),
      'deploy',
      'Server',
      ...recipe,
      '--ignorefile',
      this.recipe('dockerignore'),
    ];
    await step(
      '서버를 Fly.io에 배포하지 못했어요.',
      [...deploy, '--remote-only', '--ha=false', '--yes', ...image],
      this.copy,
      signal,
    );
  }

  /** 배포는 떠 있는 서버를 바꿔 끼우기만 해서, 정한 수만큼 띄우거나 끄는 일은 따로 해요. */
  private async scale(app: string, machines: number, signal: AbortSignal): Promise<void> {
    const config = ['--app', app, '--config', this.recipe('fly.toml')];
    await step(
      `서버를 ${machines}대로 맞추지 못했어요.`,
      [...this.flyctl(), 'scale', 'count', String(machines), ...config, '--yes'],
      this.copy,
      signal,
    );
  }

  /** 바깥에서 부른 요청에 서버가 답할 때까지 기다려요. 처음 올린 주소는 퍼지는 데 시간이 걸려요. */
  private async wake(app: string, signal: AbortSignal): Promise<void> {
    const until = Date.now() + this.wakeMs;
    while (!(await isAnswering(this.site(app)))) {
      if (Date.now() > until) throw new Error('서버를 배포했지만 응답하지 않아요.');
      await rest(this.askMs, undefined, { signal });
    }
  }

  private async logs(app: string, signal: AbortSignal): Promise<string> {
    const { tail } = await run([...this.flyctl(), 'logs', '--app', app, '--no-tail'], this.copy, signal);
    return tail;
  }

  private async keepApi(signal: AbortSignal): Promise<void> {
    const file = this.recipe('api.json');
    writeFileSync(file, await this.readApi(signal));
    const blob = (await must(['git', 'hash-object', '-w', file], this.app, signal)).trim();
    await must(['git', 'update-ref', SERVED_REF, blob], this.app, signal);
  }
}

/** 앱의 서버는 모르는 주소에도 JSON으로 답해요. 뜨지 않았으면 Fly.io가 502나 503으로 답해요. */
async function isAnswering(site: string): Promise<boolean> {
  try {
    const { status } = await fetch(site, { signal: AbortSignal.timeout(ASK_MS) });
    return status < 500;
  } catch {
    return false;
  }
}

const dockerfile = (node: string): string => `FROM node:${node}-slim
WORKDIR /app
ENV NODE_ENV=production
COPY . .
RUN npm ci --omit=dev --no-audit --no-fund
CMD ["node", "src/main.ts"]
`;

/** Fly.io에는 서울이 없어서 가장 가까운 도쿄에 둬요. */
const config = (app: string, { size, memoryMb }: Serving['hosting']): string => `app = "${app}"
primary_region = "nrt"

[env]
PORT = "8080"

[http_service]
internal_port = 8080
force_https = true
auto_stop_machines = "off"
min_machines_running = 1

[[vm]]
size = "${size}"
memory = "${memoryMb}mb"
`;

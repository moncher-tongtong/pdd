import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { INestApplicationContext } from '@nestjs/common';
import { DirectoryService } from '../features/directory/directory.service.js';
import { RunnerService } from '../features/runner/runner.service.js';
import { prepared, preparedAdmin } from '../prepared.js';
import { Settings } from '../settings.js';
import { FakeGitHub, fakeId } from './fake-github.js';
import { admitted, seeded } from './seed.js';

const HOST = '127.0.0.1';
const PORT = 3000;
const ADMIN_PORT = 3001;
const GITHUB_PORT = 3002;

const DATA = fileURLToPath(new URL('../../../.build/dev', import.meta.url));
const RUNNER = fileURLToPath(new URL('../runner/main.js', import.meta.url));
/** 다시 띄워도 같은 Mac으로 알아보게 정해 둔 id예요. */
const MAC = '00000000-0000-4000-8000-000000000000';
const RESTART_MILLISECONDS = 1000;

// 프로젝트 하나에서 놓친 실패가 다른 프로젝트까지 끄지 않게 해요.
process.on('unhandledRejection', (reason) => console.error(reason));

const gitHub = `http://${HOST}:${GITHUB_PORT}`;
new FakeGitHub().server.listen(GITHUB_PORT, HOST);

const settings = new Settings(
  DATA,
  `http://${HOST}:${PORT}`,
  { id: 'dev', secret: 'dev', web: gitHub, api: gitHub },
  // 브라우저는 운영자 화면을 띄운 Vite로 열고, Vite가 API를 여기로 넘겨요.
  { url: `http://${HOST}:5173`, operators: [fakeId('operator')] },
);
const app = await prepared(settings);
app.enableShutdownHooks([], { useProcessExit: true });
await app.listen(PORT, HOST);
const folders = process.argv.slice(2);
if (folders.length) {
  const { person, workspace } = seeded(app);
  const token = admitted(app, person, MAC, '이 컴퓨터');
  run({ server: settings.url, token, folders: await linked(app, { person, workspace, folders }) });
}
console.log(`서버를 띄웠어요: ${settings.url}`);
await (await preparedAdmin(settings, app)).listen(ADMIN_PORT, HOST);
console.log(`운영자 서버를 띄웠어요: http://${HOST}:${ADMIN_PORT}`);
console.log('끄려면 Ctrl-C를 눌러요.');

/** 폴더마다 이름이 같은 프로젝트를 이 Mac에 이어요. 없으면 만들어요. 폴더 이름이 같은 앱은 앞에 적은 것만 이어요. */
async function linked(
  app: INestApplicationContext,
  { person, workspace, folders }: { person: string; workspace: string; folders: string[] },
): Promise<Record<string, string>> {
  const runners = app.get(RunnerService);
  const at: Record<string, string> = {};
  for (const picked of folders) {
    try {
      const { folder, name, problem } = JSON.parse(
        execFileSync(process.execPath, [RUNNER, 'look', picked], { encoding: 'utf8' }),
      ) as { folder: string; name: string; problem?: string };
      if (problem) throw new Error(problem);
      const known = app
        .get(DirectoryService)
        .known(workspace, person)
        .find(({ project }) => project.name === name);
      if (known && known.project.id in at)
        throw new Error(`이름이 같은 폴더를 이미 이었어요. 폴더 이름을 바꿔서 다시 띄워요: ${folder}`);
      const { id } = known
        ? await runners.link(known.project.id, { runner: MAC }, person)
        : runners.start({ workspace, name, runner: MAC }, person);
      at[id] = folder;
      console.log(`${name}: ${settings.url}/projects/${id}`);
    } catch (error) {
      // 잇지 못한 폴더가 있어도 까닭만 알리고 나머지로 띄워요.
      console.error((error as Error).message);
    }
  }
  return at;
}

/** 맥앱처럼 러너를 띄워 두고, 꺼지면 다시 띄워요. 러너는 표준 입력이 닫히면 꺼져서 서버보다 오래 남지 않아요. */
function run(order: { server: string; token: string; folders: Record<string, string> }): void {
  const runner = spawn(
    process.execPath,
    [RUNNER, '--copies', join(DATA, 'copies'), '--keys', join(DATA, 'keys')],
    {
      stdio: ['pipe', 'ignore', 'inherit'],
    },
  );
  runner.stdin.write(`${JSON.stringify(order)}\n`);
  runner.once('exit', () => setTimeout(() => run(order), RESTART_MILLISECONDS));
}

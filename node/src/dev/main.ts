import { fileURLToPath } from 'node:url';
import { DirectoryService } from '../features/directory/directory.service.js';
import { prepared } from '../prepared.js';
import { ProjectApps } from '../project-apps.js';
import { Settings } from '../settings.js';
import { FakeGitHub } from './fake-github.js';

const HOST = '127.0.0.1';
const PORT = 3000;
const GITHUB_PORT = 3002;

// 프로젝트 하나에서 놓친 실패가 다른 프로젝트까지 끄지 않게 해요.
process.on('unhandledRejection', (reason) => console.error(reason));

const gitHub = `http://${HOST}:${GITHUB_PORT}`;
new FakeGitHub().server.listen(GITHUB_PORT, HOST);

const settings = new Settings(
  fileURLToPath(new URL('../../../.build/dev', import.meta.url)),
  `http://${HOST}:${PORT}`,
  { id: 'dev', secret: 'dev', web: gitHub, api: gitHub },
);
const app = await prepared(settings);
app.enableShutdownHooks([], { useProcessExit: true });
for (const folder of process.argv.slice(2)) {
  try {
    const { id, name } = app.get(DirectoryService).register(folder);
    console.log(`${name}: ${settings.url}/projects/${id}`);
  } catch (error) {
    // 보관한 프로젝트는 서버가 떠 있어야 앱에서 되살릴 수 있어요. 그래서 맡지 못한 폴더가 있어도 까닭만 알리고 띄워요.
    console.error((error as Error).message);
  }
}
await app.listen(PORT, HOST);
const projects = app.get(ProjectApps);
projects.url = settings.url;
void projects.openAll();
console.log(`서버를 띄웠어요: ${settings.url}`);
console.log('끄려면 Ctrl-C를 눌러요.');

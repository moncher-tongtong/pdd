import { fileURLToPath } from 'node:url';
import { DirectoryService } from '../features/directory/directory.service.js';
import { prepared } from '../prepared.js';
import { ProjectApps } from '../project-apps.js';
import { Settings } from '../settings.js';
import { FakeGitHub } from './fake-github.js';
import { seeded } from './seed.js';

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
const projects = app.get(ProjectApps);
projects.url = settings.url;
const folders = process.argv.slice(2);
if (folders.length) {
  const { person, workspace } = seeded(app);
  const directoryService = app.get(DirectoryService);
  for (const folder of folders) {
    try {
      const { id, name } = directoryService.register(folder, workspace, person);
      console.log(`${name}: ${settings.url}/projects/${id}`);
      // 서버가 꺼질 때 만들던 것을 아무도 열지 않아도 이어서 만들어요.
      void projects.opened(directoryService.place(id)!);
    } catch (error) {
      // 보관한 프로젝트는 서버가 떠 있어야 앱에서 되살릴 수 있어요. 그래서 맡지 못한 폴더가 있어도 까닭만 알리고 띄워요.
      console.error((error as Error).message);
    }
  }
}
await app.listen(PORT, HOST);
console.log(`서버를 띄웠어요: ${settings.url}`);
console.log('끄려면 Ctrl-C를 눌러요.');

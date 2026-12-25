import { fileURLToPath } from 'node:url';
import { serve } from '../prepared.js';
import { Settings } from '../settings.js';
import { FakeGitHub, fakeId } from './fake-github.js';

const HOST = '127.0.0.1';
const PORT = 3000;
const ADMIN_PORT = 3001;
const GITHUB_PORT = 3002;

const DATA = fileURLToPath(new URL('../../../.build/dev', import.meta.url));

const gitHub = `http://${HOST}:${GITHUB_PORT}`;
new FakeGitHub().server.listen(GITHUB_PORT, HOST);

const settings = new Settings(
  DATA,
  `http://${HOST}:${PORT}`,
  { id: 'dev', secret: 'dev', web: gitHub, api: gitHub, actions: gitHub },
  // 브라우저는 운영자 화면을 띄운 Vite로 열고, Vite가 API를 여기로 넘겨요.
  { url: `http://${HOST}:5173`, operators: [fakeId('operator')] },
);
await serve(settings, { port: PORT, adminPort: ADMIN_PORT, host: HOST });
console.log('끄려면 Ctrl-C를 눌러요.');

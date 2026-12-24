import { parseArgs } from 'node:util';
import type { Server } from '../commands/serve.command.js';
import { announce, registered, runningServer } from './running.js';
import { usage } from './usage.js';

export async function serve(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      port: { type: 'string' },
      host: { type: 'string' },
      name: { type: 'string' },
      // 맥앱이 띄운 서버예요. 맥앱이 꺼져서 표준 입력이 닫히면 함께 꺼지고, 맡길 폴더는 맥앱이 알려요.
      attached: { type: 'boolean', default: false },
    },
  });
  const { port = '3000', host = '127.0.0.1', name, attached } = values;
  const [folder = '.', ...extra] = positionals;
  if (extra.length) return usage();
  const running = await runningServer();
  if (running && !attached && (values.port ?? values.host ?? name) !== undefined) {
    console.error(`이미 ${running.url} 에 떠 있어요. 다른 주소로 띄우려면 먼저 꺼요.`);
    return 1;
  }
  try {
    const server = running ?? (await started({ port: Number(port), host, name }));
    if (attached) {
      if (!running) process.stdin.resume().once('end', () => process.kill(process.pid, 'SIGTERM'));
      // 로그인 셸이 앞에 다른 말을 찍을 수 있어서 맥앱이 알아볼 모양으로 알려요.
      console.log(JSON.stringify({ pdd: server.url, key: server.key }));
      return 0;
    }
    const { at, archived } = await registered(server, folder);
    if (archived) console.error(archived);
    if (running) {
      if (archived) return 1;
      console.log(`떠 있는 서버에 더했어요: ${at}`);
      return 0;
    }
    // 보관한 프로젝트를 되살리려면 떠 있는 서버가 있어야 해서, 맡지 않았어도 켜 둬요.
    console.log(`서버를 띄웠어요: ${at}`);
    console.log('끄려면 Ctrl-C를 눌러요.');
    return 0;
  } catch (error) {
    console.error((error as Error).message);
    // 이미 듣고 있어도 꺼요.
    process.exit(1);
  }
}

async function started(serving: { port: number; host: string; name?: string }): Promise<Server> {
  const command = await import('../commands/serve.command.js');
  const server = await command.serve(serving);
  announce(server);
  return server;
}

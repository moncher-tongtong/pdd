import { parseArgs } from 'node:util';
import { announce, runningServer } from './running.js';

export async function serve(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      port: { type: 'string', default: '3000' },
      host: { type: 'string', default: '127.0.0.1' },
      name: { type: 'string' },
      // 맥앱이 띄운 서버예요. 맥앱이 꺼져서 표준 입력이 닫히면 함께 꺼지고, 스캐너도 스스로 띄워요.
      attached: { type: 'boolean', default: false },
    },
  });
  const { port, host, name, attached } = values;
  const running = await runningServer();
  if (running && running.folder !== process.cwd()) {
    console.error(
      `이름이 같은 다른 폴더의 서버가 떠 있어요. 데이터가 섞이지 않게 먼저 꺼요: ${running.folder}`,
    );
    return 1;
  }
  if (running && !attached) {
    console.error(`이미 ${running.url} 에 떠 있어요.`);
    return 1;
  }
  if (running) {
    tell(running.url);
    return 0;
  }
  const command = await import('../commands/serve.command.js');
  const url = await command.serve({ port: Number(port), host, name, scans: attached });
  announce(url);
  if (attached) {
    process.stdin.resume().once('end', () => process.kill(process.pid, 'SIGTERM'));
    tell(url);
  } else console.log(`${url} 에서 맵을 보여 줘요. 끄려면 Ctrl-C를 눌러요.`);
  return 0;
}

/** 로그인 셸이 앞에 다른 말을 찍을 수 있어서 맥앱이 알아볼 모양으로 알려요. */
const tell = (url: string): void => console.log(JSON.stringify({ pdd: url }));

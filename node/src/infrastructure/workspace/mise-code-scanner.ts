import { CodeScanner } from '../../features/code-structure/interfaces/code-scanner.interface.js';
import { spawnGroup } from '../process/group.process.js';

/**
 * 무엇을 읽을지는 앱의 `mise.toml`이 정해요. `$0`은 스캐너가 보낼 주소예요. 셸이 `*`를 펼치지 않아야 새로 만든 폴더도 읽어요.
 * `TEST_RESULTS`가 없는 앱은 결과 폴더가 없으면 멈추는 옛 `codemap`을 써서 폴더를 먼저 만들어요.
 */
const WATCH = `set -e
[ -n "$TEST_RESULTS" ] || mkdir -p "$TEST_DERIVED_DATA/Logs/Test"
set -f
exec codemap --sources $APP_SOURCES --tests $TEST_SOURCES \\
  --results \${TEST_RESULTS:-"$TEST_DERIVED_DATA/Logs/Test"} \\
  --definition product/map.json --send "$0" --watch`;

/** 앱 저장소가 고정한 스캐너를 띄워요. */
export class MiseCodeScanner extends CodeScanner {
  constructor(private readonly app: string) {
    super();
  }

  watch(server: string, signal: AbortSignal): Promise<string> {
    const child = spawnGroup('mise', ['exec', '--', 'sh', '-c', WATCH, server], this.app, signal);
    let told = '';
    child.stdout.resume();
    child.stderr.on('data', (chunk: Buffer) => (told = (told + chunk.toString()).slice(-1000)));
    return new Promise((resolve) => {
      child.once('error', ({ message }) => resolve(message));
      child.once('close', () => resolve(told.trim()));
    });
  }
}

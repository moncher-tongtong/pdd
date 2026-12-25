import { execFile, spawnSync } from 'node:child_process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { crash } from './qa-crash.js';

const KEYCHAIN = 'data/Library/Keychains/keychain-2-debug.db';
const KEYCHAIN_TABLES = ['genp', 'inet', 'cert', 'keys'];

const execute = promisify(execFile);
const simctl = (...args: string[]) => execute('xcrun', ['simctl', ...args]);
const biometrics = (...args: string[]) =>
  execute('xcrun', ['devicectl', 'device', args[0], 'biometrics', ...args.slice(1)]);

const read = (app: string, key: string): string =>
  spawnSync('plutil', ['-extract', key, 'raw', join(app, 'Info.plist')], { encoding: 'utf8' }).stdout.trim();

/** 시뮬레이터에 깔린 앱이에요. 앱 안에서도 시험 안에서도 할 수 없는 일을 Mac에서 해요. */
export class QaPhone {
  /** 이번 시나리오를 시작한 때예요. */
  private since = 0;

  private constructor(
    private readonly simulator: string,
    private readonly bundle: string,
    /** 빌드한 앱이에요. */
    private readonly app: string,
    /** 고치기 전의 `Info.plist`예요. */
    private readonly original: Buffer,
  ) {}

  /** 빌드한 앱이 `server`를 부르게 고쳐요. 앱을 켤 때 Xcode가 빌드한 것을 다시 깔기도 해서, 깔린 앱을 고치면 사라져요. */
  static async found(
    simulator: string,
    bundle: string,
    derivedData: string,
    server: string,
  ): Promise<QaPhone> {
    const app = globSync(join(derivedData, 'Build/Products/*-iphonesimulator/*.app')).find(
      (path) => read(path, 'CFBundleIdentifier') === bundle,
    );
    if (!app) throw new Error(`\`${derivedData}\`에 빌드한 앱이 없어요: ${bundle}`);
    await biometrics('settings', '--enable', '--device', simulator);
    const plist = join(app, 'Info.plist');
    const original = readFileSync(plist);
    // 켤 때 환경 변수로 넘기면 알림이나 링크로 켜진 앱은 받지 못해요.
    await execute('plutil', ['-replace', 'ServerURL', '-string', server, plist]);
    return new QaPhone(simulator, bundle, app, original);
  }

  /** 앱을 처음 깐 때로 되돌려요. 저장한 것, 허락한 것, 키체인에 넣은 것이 모두 사라져요. 다른 앱의 것은 그대로예요. */
  async reset(): Promise<void> {
    await simctl('uninstall', this.simulator, this.bundle);
    this.forgetKeychain();
    await simctl('install', this.simulator, this.app);
    this.since = Date.now();
  }

  /** 다 돌린 뒤에 사람이 켜면 원래 부르던 서버를 부르게 해요. */
  async restore(): Promise<void> {
    writeFileSync(join(this.app, 'Info.plist'), this.original);
    await this.reset();
  }

  async push(payload: unknown): Promise<void> {
    const pushed = simctl('push', this.simulator, this.bundle, '-');
    pushed.child.stdin!.end(JSON.stringify(payload));
    await pushed;
  }

  /** 지금 떠 있는 얼굴 인식에 맞는 얼굴이나 다른 얼굴을 대요. */
  async showFace(isRight: boolean): Promise<void> {
    await biometrics('simulate', isRight ? '--success' : '--failure', '--device', this.simulator);
  }

  /** 앱이 꺼진 까닭이에요. */
  crash(): Promise<string> {
    return crash(this.simulator, basename(this.app), this.bundle, this.since);
  }

  /** 앱을 지워도 키체인은 남아요. `simctl keychain reset`은 다른 앱의 로그인까지 지워서 이 앱의 항목만 지워요. */
  private forgetKeychain(): void {
    const devices = join(homedir(), 'Library/Developer/CoreSimulator/Devices');
    const database = new DatabaseSync(join(devices, this.simulator, KEYCHAIN), { timeout: 5_000 });
    for (const table of KEYCHAIN_TABLES) {
      // 묶음의 이름은 `<팀>.<번들 ID>`예요.
      database.prepare(`DELETE FROM ${table} WHERE substr(agrp, instr(agrp, '.') + 1) = ?`).run(this.bundle);
    }
    database.close();
  }
}

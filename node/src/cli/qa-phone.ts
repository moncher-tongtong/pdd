import { execFile, spawnSync } from 'node:child_process';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as rest } from 'node:timers/promises';
import { promisify } from 'node:util';
import { crashes, described } from './crash.js';

const KEYCHAIN = 'data/Library/Keychains/keychain-2-debug.db';
const KEYCHAIN_TABLES = ['genp', 'inet', 'cert', 'keys'];
/** 앱이 꺼진 까닭이 나오기를 이만큼 기다려요. */
const CRASH_SECONDS = 15;

const execute = promisify(execFile);
const simctl = (...args: string[]) => execute('xcrun', ['simctl', ...args]);
const biometrics = (...args: string[]) =>
  execute('xcrun', ['devicectl', 'device', args[0], 'biometrics', ...args.slice(1)]);

const read = (app: string, key: string): string =>
  spawnSync('plutil', ['-extract', key, 'raw', join(app, 'Info.plist')], { encoding: 'utf8' }).stdout.trim();

/** 시뮬레이터에 깔린 앱이에요. 앱 안에서도 시험 안에서도 할 수 없는 일을 Mac에서 해요. */
export class QaPhone {
  /** 이번 시나리오를 시작한 때예요. */
  private since = new Date(0);
  /** 시뮬레이터의 파일이 모두 든 폴더예요. */
  private readonly home: string;

  private constructor(
    private readonly simulator: string,
    private readonly bundle: string,
    /** 빌드한 앱이에요. */
    private readonly app: string,
    /** 고치기 전의 `Info.plist`예요. */
    private readonly original: Buffer,
  ) {
    this.home = join(homedir(), 'Library/Developer/CoreSimulator/Devices', simulator);
  }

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
    await this.reinstall();
    this.forgetKeychain();
    this.since = new Date();
  }

  /** 사용자가 앱을 지웠다 다시 깐 것처럼 해요. 저장한 것과 허락한 것은 사라지고 키체인에 넣은 것은 남아요. */
  async reinstall(): Promise<void> {
    await simctl('uninstall', this.simulator, this.bundle);
    await simctl('install', this.simulator, this.app);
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
  async crash(): Promise<string> {
    const app = { name: basename(this.app, '.app'), folder: this.home };
    for (let waited = 0; waited < CRASH_SECONDS; waited++) {
      const last = (await crashes(app, this.since)).at(-1);
      if (last) return described(last);
      await rest(1_000);
    }
    return 'Mac이 남긴 까닭이 없어요.';
  }

  /** `simctl keychain reset`은 다른 앱의 로그인까지 지워서 이 앱의 항목만 지워요. */
  private forgetKeychain(): void {
    const database = new DatabaseSync(join(this.home, KEYCHAIN), { timeout: 5_000 });
    for (const table of KEYCHAIN_TABLES) {
      // 묶음의 이름은 `<팀>.<번들 ID>`예요.
      database.prepare(`DELETE FROM ${table} WHERE substr(agrp, instr(agrp, '.') + 1) = ?`).run(this.bundle);
    }
    database.close();
  }
}

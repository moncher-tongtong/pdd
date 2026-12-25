import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { StoreApp, StoreVersion } from '../../../features/release/entities/release.entity.js';
import { AppStore } from '../../../features/release/interfaces/app-store.interface.js';
import type {
  StoreKey,
  Submission,
  Submitted,
  Upload,
} from '../../../features/release/interfaces/app-store.interface.js';
import { must, run, step } from '../../workspace/command.js';
import { miseEnv } from '../../workspace/mise-env.js';
import { openRelease } from '../../workspace/reading-copy.js';
import { KeyFolder } from '../key.folder.js';
import { isOutdated, keepOut } from '../last-out.js';
import { AppStoreConnect } from './app-store-connect.api.js';
import type { Resource } from './app-store-connect.api.js';

const APPLE = 'https://api.appstoreconnect.apple.com';

const KEY = 'AuthKey.p8';
const KEY_IDS = 'key.json';

const NO_KEY = '연결한 Mac에 App Store Connect 키가 없어요. 설정의 배포에서 키를 다시 연결해 주세요.';

const OLD_APP =
  '앱의 템플릿이 예전 버전이라 배포할 수 없어요. PDD 저장소의 README에 있는 "0.0.4까지의 앱 고치기"를 따라 고친 뒤 다시 제출해 주세요.';

const NO_SERVER =
  '앱이 쓸 서버가 없어요. 설정의 배포에서 앱의 서버를 배포할 Fly.io를 연결한 뒤 다시 제출해 주세요.';

const OUTDATED =
  '이 버전보다 나중에 합친 코드를 이미 App Store Connect에 업로드했어요. 앱이 예전 버전으로 돌아가지 않게 이번에는 업로드하지 않았어요. 새로 합친 기능을 배포하면 함께 제출돼요.';

/** 그 앱으로 마지막에 올린 커밋이에요. */
const outRef = (app: string): string => `refs/nod/uploaded/${app}`;

const ARCHIVE = '.build/release.xcarchive';
const OPTIONS = '.build/release.plist';

/** 빌드를 바꿔서 심사에 낼 수 있는 버전이에요. */
const EDITABLE = [
  'PREPARE_FOR_SUBMISSION',
  'READY_FOR_REVIEW',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY',
  'DEVELOPER_REJECTED',
];

/** 아직 심사를 통과하지 않아서, 제출하면 함께 가는 항목이에요. */
const PENDING = ['READY_FOR_REVIEW', 'REJECTED'];

/** `reviewSubmissions` 가운데 아직 내지 않았거나 반려된 것이에요. */
const OPEN = 'READY_FOR_REVIEW,UNRESOLVED_ISSUES';

type Version = Resource<{ versionString: string; appVersionState: string }>;
type Build = Resource<{ processingState: string; usesNonExemptEncryption: boolean | null }>;

/** 이 Mac에서 앱을 빌드해 올리고, App Store Connect API로 심사에 내요. */
export class AppleAppStore extends AppStore {
  private readonly keys: KeyFolder;

  /** `app`은 앱 저장소, `copy`는 배포할 커밋을 여는 사본, `keys`는 열쇠를 두는 폴더예요. */
  constructor(
    private readonly app: string,
    private readonly copy: string,
    keys: string,
    private readonly url = APPLE,
  ) {
    super();
    this.keys = new KeyFolder(keys, NO_KEY);
  }

  async connect(key: StoreKey): Promise<void> {
    await new AppStoreConnect(key, this.url).list('/v1/apps');
    const { issuer, key: id, secret } = key;
    this.keys.keep(KEY, secret);
    this.keys.keep(KEY_IDS, JSON.stringify({ issuer, key: id }));
  }

  async apps(): Promise<StoreApp[]> {
    const apps = await this.open().list<{ name: string }>('/v1/apps');
    return apps.map(({ id, attributes: { name } }) => ({ id, name }));
  }

  async versions(app: string): Promise<StoreVersion[]> {
    const versions = await this.versionsOf(this.open(), app);
    return versions.map(({ attributes: { versionString, appVersionState } }) => ({
      version: versionString,
      state: appVersionState,
    }));
  }

  async upload({ app, commit, version, build, server }: Upload, signal: AbortSignal): Promise<void> {
    const connect = this.open();
    if (await this.find(connect, { app, version, build })) return;
    if (await isOutdated(this.app, outRef(app), commit, signal)) throw new Error(OUTDATED);
    const { bundleId } = (await connect.one<{ bundleId: string }>(`/v1/apps/${app}`)).attributes;
    const team = await this.team(connect, bundleId);
    await openRelease(this.app, this.copy, commit, signal);
    if (!(await run(['mise', 'tasks', 'info', 'archive'], this.copy, signal)).ok) throw new Error(OLD_APP);
    rmSync(join(this.copy, ARCHIVE), { recursive: true, force: true });
    const { issuer, key } = this.ids();
    const signing = [
      '-allowProvisioningUpdates',
      '-authenticationKeyPath',
      this.keys.path(KEY),
      '-authenticationKeyID',
      key,
      '-authenticationKeyIssuerID',
      issuer,
    ];
    const settings = [
      `MARKETING_VERSION=${version}`,
      `CURRENT_PROJECT_VERSION=${build}`,
      `DEVELOPMENT_TEAM=${team}`,
      ...(server ? [`SERVER_URL=${server}`] : []),
    ];
    const archive = ['mise', 'run', 'archive', '--', ARCHIVE, ...signing, ...settings];
    await step('앱을 빌드하지 못했어요.', archive, this.copy, signal);
    await this.checkArchive(bundleId, { version, build, server }, signal);
    writeFileSync(join(this.copy, OPTIONS), exportOptions(team));
    const send = ['-archivePath', ARCHIVE, '-exportOptionsPlist', OPTIONS, '-exportPath', '.build/release'];
    await step(
      '빌드한 앱을 App Store Connect에 업로드하지 못했어요.',
      ['xcodebuild', '-exportArchive', ...send, ...signing],
      this.copy,
      signal,
    );
    await keepOut(this.app, outRef(app), commit, signal);
  }

  async submit({ app, version, build, notes, exempt }: Submission, signal: AbortSignal): Promise<Submitted> {
    const connect = this.open();
    const uploaded = await this.find(connect, { app, version, build });
    if (!uploaded || uploaded.attributes.processingState === 'PROCESSING') return 'processing';
    if (uploaded.attributes.processingState !== 'VALID') return 'broken';
    const versions = await this.versionsOf(connect, app);
    const found = versions.find(({ attributes }) => attributes.versionString === version);
    if (found && !EDITABLE.includes(found.attributes.appVersionState)) {
      const { id } = await connect.one(`/v1/appStoreVersions/${found.id}/build`);
      if (id === uploaded.id) return 'submitted';
      throw new Error(`App Store Connect에서 ${version} 버전을 다른 빌드로 이미 심사에 제출했어요.`);
    }
    signal.throwIfAborted();
    if (exempt && uploaded.attributes.usesNonExemptEncryption === null)
      await connect.update('builds', uploaded.id, { usesNonExemptEncryption: false });
    const platform = await this.platform();
    const { id } =
      found ??
      (await connect.create(
        'appStoreVersions',
        { platform, versionString: version },
        { app: ['apps', app] },
      ));
    const chosen = { build: ['builds', uploaded.id] } satisfies Record<string, [string, string]>;
    await connect.update('appStoreVersions', id, { releaseType: 'AFTER_APPROVAL' }, chosen);
    // 첫 버전에는 새로운 기능을 적는 칸이 없어요.
    if (versions.some((other) => other.id !== id))
      for (const local of await connect.list(`/v1/appStoreVersions/${id}/appStoreVersionLocalizations`))
        await connect.update('appStoreVersionLocalizations', local.id, { whatsNew: notes });
    signal.throwIfAborted();
    await this.send(connect, app, platform, id);
    return 'submitted';
  }

  /** 반려된 제출이 있으면 고쳤다고 알려서 다시 내고, 없으면 새로 만들어 내요. */
  private async send(
    connect: AppStoreConnect,
    app: string,
    platform: string,
    version: string,
  ): Promise<void> {
    const query = { 'filter[app]': app, 'filter[platform]': platform, 'filter[state]': OPEN };
    const [open] = await connect.list('/v1/reviewSubmissions', query);
    const { id } = open ?? (await connect.create('reviewSubmissions', { platform }, { app: ['apps', app] }));
    const items = await connect.list<{ state: string }>(`/v1/reviewSubmissions/${id}/items`, {
      include: 'appStoreVersion',
    });
    const left = items.filter(({ attributes: { state } }) => PENDING.includes(state));
    const isOurs = ({ relationships }: Resource): boolean =>
      relationships?.appStoreVersion?.data?.id === version;
    if (!left.every(isOurs))
      throw new Error(
        'App Store Connect에 아직 제출하지 않은 다른 심사 항목이 있어요. 함께 제출될 수 있어서 이 버전을 제출하지 않았어요. 그 항목을 먼저 제출하거나 지운 뒤 다시 제출해 주세요.',
      );
    if (!left.length)
      await connect.create(
        'reviewSubmissionItems',
        {},
        { reviewSubmission: ['reviewSubmissions', id], appStoreVersion: ['appStoreVersions', version] },
      );
    for (const item of left)
      if (item.attributes.state === 'REJECTED')
        await connect.update('reviewSubmissionItems', item.id, { resolved: true });
    await connect.update('reviewSubmissions', id, { submitted: true });
  }

  private async versionsOf(connect: AppStoreConnect, app: string): Promise<Version[]> {
    return connect.list(`/v1/apps/${app}/appStoreVersions`, { 'filter[platform]': await this.platform() });
  }

  private async find(
    connect: AppStoreConnect,
    { app, version, build }: Pick<Upload, 'app' | 'version' | 'build'>,
  ): Promise<Build | undefined> {
    const [found] = await connect.list<Build['attributes']>('/v1/builds', {
      'filter[app]': app,
      'filter[version]': build,
      'filter[preReleaseVersion.version]': version,
      'filter[preReleaseVersion.platform]': await this.platform(),
    });
    return found;
  }

  /** 앱의 팀 ID예요. App Store Connect가 번들 ID의 앞에 붙인 것과 같아요. */
  private async team(connect: AppStoreConnect, bundle: string): Promise<string> {
    // 이름이 이 번들 ID로 시작하는 다른 것도 함께 와요.
    const found = await connect.list<{ identifier: string; seedId: string }>('/v1/bundleIds', {
      'filter[identifier]': bundle,
    });
    const own = found.find(({ attributes: { identifier } }) => identifier === bundle);
    if (!own) throw new Error(`연결한 키로는 앱의 번들 ID를 볼 수 없어요: ${bundle}`);
    return own.attributes.seedId;
  }

  /** 다른 앱을 골랐거나 앱이 버전을 따르지 않으면, 올린 뒤에는 알 수 없어서 올리기 전에 봐요. */
  private async checkArchive(
    bundle: string,
    { version, build, server }: Pick<Upload, 'version' | 'build' | 'server'>,
    signal: AbortSignal,
  ): Promise<void> {
    const read = ['plutil', '-extract', 'ApplicationProperties', 'json', '-o', '-', `${ARCHIVE}/Info.plist`];
    const made = JSON.parse(await must(read, this.copy, signal)) as Record<string, string>;
    if (made.CFBundleIdentifier !== bundle)
      throw new Error(
        `배포 설정에서 고른 앱과 이 저장소의 앱이 달라요. 고른 앱: ${bundle}, 저장소의 앱: ${made.CFBundleIdentifier}`,
      );
    if (made.CFBundleShortVersionString !== version || made.CFBundleVersion !== build)
      throw new Error(OLD_APP);
    const contents = (await this.platform()) === 'MAC_OS' ? '/Contents' : '';
    const info = `${ARCHIVE}/Products/${made.ApplicationPath}${contents}/Info.plist`;
    const address = await run(['plutil', '-extract', 'ServerURL', 'raw', '-o', '-', info], this.copy, signal);
    const url = address.ok ? address.stdout.trim() : '';
    if (server && url !== server) throw new Error(OLD_APP);
    if (/^http:\/\/(127\.0\.0\.1|localhost)\b/.test(url)) throw new Error(NO_SERVER);
  }

  private async platform(): Promise<string> {
    return (await miseEnv(this.app)).SDK === 'macosx' ? 'MAC_OS' : 'IOS';
  }

  private open(): AppStoreConnect {
    return new AppStoreConnect({ ...this.ids(), secret: this.keys.read(KEY) }, this.url);
  }

  private ids(): Omit<StoreKey, 'secret'> {
    return JSON.parse(this.keys.read(KEY_IDS)) as Omit<StoreKey, 'secret'>;
  }
}

const exportOptions = (team: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>${team}</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict>
</plist>
`;

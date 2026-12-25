import { Subject } from 'rxjs';
import { MANAGER, NO_MAC, teamIn } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteReleaseRepository } from '../../infrastructure/sqlite/sqlite-release.repository.js';
import { Place } from '../../place.js';
import { acting } from '../account/account.service.js';
import type { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { Landed } from '../request-build/entities/request-build.entity.js';
import type { RequestBuildRepository } from '../request-build/interfaces/request-build-repository.interface.js';
import type { RequestBuildService } from '../request-build/request-build.service.js';
import { LostCall } from '../runner/interfaces/mac.interface.js';
import { WATCH_MILLISECONDS } from './constants/release.constant.js';
import type { StoreVersion } from './entities/release.entity.js';
import type { AppHost, Inspected, Inspecting, Serving } from './interfaces/app-host.interface.js';
import type { AppStore, Submission, Submitted, Upload } from './interfaces/app-store.interface.js';
import type { CurrentRelease, ReleaseResponse } from './interfaces/release-response.interface.js';
import { ReleaseService } from './release.service.js';

const APPS = [{ id: '1', name: 'Shop' }];
const KEY = { issuer: '69a6de70-0000-47e3-e053-5b8c7c11a4d1', key: 'ABCDE12345', secret: 'p8' };

/** 심사에 내면 심사를 기다리는 버전이 되고, 심사의 끝은 테스트가 정하는 App Store Connect예요. */
class FakeStore implements AppStore {
  known: StoreVersion[] = [];
  uploads: Upload[] = [];
  submissions: Submission[] = [];
  answers: Submitted[] = [];
  failure?: Error;

  async connect(): Promise<void> {}
  async apps(): Promise<typeof APPS> {
    return APPS;
  }
  async versions(): Promise<StoreVersion[]> {
    this.fail();
    return structuredClone(this.known);
  }
  async upload(upload: Upload): Promise<void> {
    this.fail();
    this.uploads.push(upload);
  }
  async submit(submission: Submission): Promise<Submitted> {
    const answer = this.answers.shift() ?? 'submitted';
    if (answer !== 'submitted') return answer;
    this.submissions.push(submission);
    this.known = this.known.filter(({ version }) => version !== submission.version);
    this.review(submission.version, 'WAITING_FOR_REVIEW');
    return answer;
  }
  review(version: string, state: string): void {
    this.known = [...this.known.filter((other) => other.version !== version), { version, state }];
  }
  private fail(): void {
    const { failure } = this;
    this.failure = undefined;
    if (failure) throw failure;
  }
}

const URL = 'https://app-0123456789abcdef.fly.dev';

/** 커밋마다 정해 둔 규격을 내놓고, 띄운 것을 적어 두는 클라우드예요. */
class FakeHost implements AppHost {
  servings: Serving[] = [];
  apis = new Map<string, Inspected['api']>();
  changed = true;
  hosting: string | null = null;
  failure?: Error;

  async connect(): Promise<void> {}
  async inspect({ commit }: Inspecting): Promise<Inspected> {
    return { api: this.apis.get(commit) ?? apiOf('/hello'), changed: this.changed, hosting: this.hosting };
  }
  async serve(serving: Serving): Promise<string> {
    const { failure } = this;
    this.failure = undefined;
    if (failure) throw failure;
    this.servings.push(serving);
    return URL;
  }
}
const apiOf = (...paths: string[]): Inspected['api'] => ({
  components: { schemas: {} },
  paths: Object.fromEntries(paths.map((path) => [path, { get: { responses: {} } }])),
});

describe('App Store 배포', () => {
  let database: ProjectDatabase;
  let store: FakeStore;
  let host: FakeHost;
  let landed: Landed[];
  let merged: Subject<string>;
  let changes: Subject<string>;
  let away: string | undefined;
  let service: ReleaseService;

  const commit = (index: number): string => String(index).padStart(40, '0');
  const land = (requestId: string, serverOnly = false): void => {
    const build = landed.length + 1;
    landed.push({ build, requestId, head: commit(build), serverOnly });
    merged.next(requestId);
  };
  const opened = (): ReleaseService =>
    new ReleaseService(
      new SqliteReleaseRepository(database),
      store,
      host,
      { landed: () => landed } as RequestBuildRepository,
      {
        find: (id: string) => ({
          id,
          label: `기능 ${id}`,
          participants: id === 'theirs' ? [minji] : [MANAGER],
          deployNow: id === 'now',
        }),
      } as unknown as FeatureRequestService,
      team,
      { ...NO_MAC, changes, away: () => away },
      new Place('shop', 'maker', '/data'),
      { landed: merged } as RequestBuildService,
    );
  const team = teamIn(new SharedDatabase(':memory:'));
  let minji: string;
  const press = (id: string): ReleaseResponse => service.press(id);
  const find = (): ReleaseResponse => service.find();
  const current = (): CurrentRelease => find().current!;
  /** 하던 일을 마치게 해요. */
  const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);
  /** App Store Connect를 `minutes`번 더 보게 해요. */
  const watch = (minutes = 6): Promise<unknown> =>
    vi.advanceTimersByTimeAsync(minutes * WATCH_MILLISECONDS + 1);
  const set = async (): Promise<void> => {
    await service.connect(KEY);
    await service.change({ app: '1', notes: '더 좋아졌어요.', exempt: true });
  };

  beforeAll(() => {
    minji = acting.run({ member: MANAGER }, () =>
      team.addMember({ name: '민지', roles: [], manages: false, guest: true }),
    ).id;
  });
  beforeEach(async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 25, 9, 30, 5) });
    database = new ProjectDatabase(':memory:');
    database.all('PRAGMA foreign_keys = OFF');
    store = new FakeStore();
    host = new FakeHost();
    landed = [];
    merged = new Subject();
    changes = new Subject();
    away = undefined;
    service = opened();
    await set();
  });
  afterEach(() => {
    service.onModuleDestroy();
    vi.useRealTimers();
  });

  it('심사하는 것이 없으면 누르자마자 올려서 심사에 내요', async () => {
    land('a');
    press('a');
    await settle();
    expect(store.uploads).toEqual([
      { app: '1', version: '1.0.0', build: '2026.1225.93005', commit: commit(1) },
    ]);
    expect(store.submissions).toEqual([
      { app: '1', version: '1.0.0', build: '2026.1225.93005', notes: '더 좋아졌어요.', exempt: true },
    ]);
    expect(current()).toMatchObject({ name: '1.0.0 버전', text: '심사 대기 중', stuck: false });
  });

  it('심사하는 동안 누른 것은 모아 뒀다가, 심사가 끝나면 한꺼번에 바로 내요', async () => {
    land('a');
    press('a');
    await settle();
    for (const id of ['b', 'c']) {
      land(id);
      press(id);
      await settle();
    }
    expect(store.uploads).toHaveLength(1);
    expect(find()).toMatchObject({
      queue: [{ requestId: 'b' }, { requestId: 'c' }],
      queueNote: '1.0.0 버전의 심사가 끝나면 모아서 바로 제출해요.',
    });

    store.review('1.0.0', 'IN_REVIEW');
    await watch(1);
    expect(current().text).toBe('심사 중');
    expect(store.uploads).toHaveLength(1);

    store.review('1.0.0', 'READY_FOR_DISTRIBUTION');
    await watch(1);
    expect(store.uploads[1]).toMatchObject({ version: '1.1.0', commit: commit(3) });
    expect(store.submissions).toHaveLength(2);
    expect(find()).toMatchObject({
      current: { name: '1.1.0 버전', features: [{ requestId: 'b' }, { requestId: 'c' }] },
      queue: [],
      past: [{ name: '1.0.0 버전', features: [{ requestId: 'a' }] }],
    });
  });

  it('App Store Connect에서 직접 낸 심사도 끝나기를 기다려요', async () => {
    store.known = [
      { version: '2.4', state: 'IN_REVIEW' },
      { version: '2.3', state: 'READY_FOR_DISTRIBUTION' },
    ];
    land('a');
    press('a');
    await settle();
    expect(store.uploads).toEqual([]);
    expect(find().queueNote).toBe(
      'App Store Connect에서 직접 제출한 2.4 버전의 심사가 끝나면 바로 제출해요.',
    );
    store.review('2.4', 'READY_FOR_DISTRIBUTION');
    await watch(1);
    expect(store.uploads).toMatchObject([{ version: '2.5' }]);
  });

  it('모르는 상태의 버전이 있으면 겹쳐 내지 않아요', async () => {
    store.known = [{ version: '1.0', state: 'SOMETHING_NEW' }];
    land('a');
    press('a');
    await settle();
    expect(store.uploads).toEqual([]);
  });

  it('내다 만 버전이 있으면 그 번호로 내요', async () => {
    store.known = [
      { version: '1.9', state: 'READY_FOR_DISTRIBUTION' },
      { version: '1.10', state: 'PREPARE_FOR_SUBMISSION' },
    ];
    land('a');
    press('a');
    await settle();
    expect(store.uploads).toMatchObject([{ version: '1.10' }]);
  });

  it('먼저 합쳐 둔 것은 누르지 않았어도 함께 나가고, 나중에 합친 것은 넣지 않아요', async () => {
    for (const id of ['a', 'b', 'c']) land(id);
    press('b');
    await settle();
    expect(store.uploads).toMatchObject([{ commit: commit(2) }]);
    expect(current().features).toEqual([
      { requestId: 'a', label: '기능 a', carried: true },
      { requestId: 'b', label: '기능 b', carried: false },
    ]);
    expect(() => press('a')).toThrow('이미 배포를 눌렀거나 다른 기능과 함께 배포된 기능이에요.');
    expect(service.requests().get('c')).toMatchObject({ offered: true });
  });

  it('반려되면 멈추고 기다리는 것도 붙잡아 두며, 고친 기능을 배포하면 같은 버전으로 묶어 다시 내요', async () => {
    land('a');
    press('a');
    await settle();
    land('b');
    press('b');
    store.review('1.0.0', 'REJECTED');
    await watch();
    expect(current()).toMatchObject({ stuck: true, text: expect.stringContaining('반려됐어요') as string });
    expect(service.ends()).toMatchObject([{ name: '1.0.0 버전', requests: ['a'] }]);
    expect(store.uploads).toHaveLength(1);

    land('fix');
    press('fix');
    await settle();
    expect(store.uploads[1]).toMatchObject({ version: '1.0.0', commit: commit(3) });
    expect(store.uploads[1].build).not.toBe(store.uploads[0].build);
    expect(current()).toMatchObject({
      stuck: false,
      features: [{ requestId: 'a' }, { requestId: 'b' }, { requestId: 'fix' }],
    });
    expect(find().queue).toEqual([]);
  });

  it('고칠 것이 App Store Connect에만 있었으면 다시 올리지 않고 심사에만 다시 내요', async () => {
    land('a');
    press('a');
    await settle();
    store.review('1.0.0', 'METADATA_REJECTED');
    await watch();
    service.retry();
    await settle();
    expect(store.uploads).toHaveLength(1);
    expect(store.submissions).toHaveLength(2);
    expect(current().stuck).toBe(false);
  });

  it('App Store Connect에서 직접 다시 제출해도 이어서 따라가요', async () => {
    land('a');
    press('a');
    await settle();
    store.review('1.0.0', 'REJECTED');
    await watch();
    store.review('1.0.0', 'WAITING_FOR_REVIEW');
    await watch(1);
    expect(current()).toMatchObject({ stuck: false, text: '심사 대기 중' });
  });

  it('Apple이 빌드를 처리하는 동안 기다리고, 끝내 나오지 않으면 멈춰서 새로 올리게 해요', async () => {
    store.answers = Array<Submitted>(200).fill('processing');
    land('a');
    press('a');
    await settle();
    await watch(3);
    expect(current().text).toBe('업로드한 빌드를 Apple이 처리하고 있어요.');
    await watch(120);
    expect(current()).toMatchObject({
      stuck: true,
      text: expect.stringContaining('나오지 않아요') as string,
    });
    store.answers = [];
    service.retry();
    await settle();
    expect(store.uploads).toHaveLength(2);
    expect(store.submissions).toMatchObject([{ build: store.uploads[1].build }]);
  });

  it('이은 Mac이 올리는 동안만 돌고 있는 일로 봐요', async () => {
    let end = (_error?: Error): void => {};
    vi.spyOn(store, 'upload').mockImplementation(
      () => new Promise((resolve, reject) => (end = (error) => (error ? reject(error) : resolve()))),
    );
    store.answers = ['processing'];
    land('a');
    land('b');
    press('b');
    await settle();
    expect(service.deploying()).toEqual({ requestId: 'a', name: '1.0.0 버전', since: current().since });
    away = 'Mac의 Nod를 켜요';
    expect(service.deploying()).toBeUndefined();
    away = undefined;
    end(new Error('빌드가 깨졌어요.'));
    await settle();
    expect(current().stuck).toBe(true);
    expect(service.deploying()).toBeUndefined();

    service.retry();
    await settle();
    expect(service.deploying()).toMatchObject({ requestId: 'a' });
    end();
    await settle();
    expect(current().text).toBe('업로드한 빌드를 Apple이 처리하고 있어요.');
    expect(service.deploying()).toBeUndefined();
  });

  it('빌드하지 못하면 까닭을 남기고 멈춰요', async () => {
    land('a');
    store.known = [{ version: '1.0.0', state: 'PREPARE_FOR_SUBMISSION' }];
    vi.spyOn(store, 'upload').mockRejectedValueOnce(new Error('서명하지 못했어요'));
    press('a');
    await settle();
    expect(current()).toMatchObject({ stuck: true, text: '서명하지 못했어요' });
    await watch(3);
    expect(store.uploads).toEqual([]);
  });

  it('App Store Connect를 잠깐 읽지 못하면 까닭을 보여 주고 다시 읽어요', async () => {
    store.failure = new Error('닿지 못했어요');
    land('a');
    press('a');
    await settle();
    expect(find()).toMatchObject({ queueNote: '닿지 못했어요', store: { problem: '닿지 못했어요' } });
    await watch(1);
    expect(store.submissions).toHaveLength(1);
  });

  it('Mac이 꺼져 있으면 켜지자마자 내고, 끊긴 일은 다시 해요', async () => {
    away = 'Mac을 켜요';
    land('a');
    press('a');
    await settle();
    expect(find().queueNote).toBe('Mac을 켜요');
    away = undefined;
    vi.spyOn(store, 'upload').mockRejectedValueOnce(new LostCall());
    changes.next('other');
    await settle();
    expect(find().queueNote).toBe('곧 제출해요.');
    changes.next('shop');
    await settle();
    expect(store.uploads).toHaveLength(1);
    expect(store.submissions).toHaveLength(1);
  });

  it('서버를 다시 띄우면 하던 배포를 이어서 해요', async () => {
    store.answers = ['processing'];
    land('a');
    press('a');
    await settle();
    service.onModuleDestroy();
    service = opened();
    service.onApplicationBootstrap();
    await settle();
    expect(store.uploads).toHaveLength(1);
    expect(store.submissions).toHaveLength(1);
  });

  it('바로 배포하기로 한 기능은 합치면 저절로 나가요', async () => {
    land('now');
    await settle();
    expect(store.submissions).toHaveLength(1);
  });

  it('기다리는 것은 참여자만 빼고, 낸 것은 뺄 수 없어요', async () => {
    store.known = [{ version: '1.0', state: 'IN_REVIEW' }];
    land('a');
    press('a');
    expect(service.withdraw('a').queue).toEqual([]);
    expect(() => service.withdraw('a')).toThrow('배포를 기다리는 기능이 아니에요.');
    press('a');
    await settle();
    store.review('1.0', 'READY_FOR_DISTRIBUTION');
    await watch(1);
    expect(() => service.withdraw('a')).toThrow('배포를 기다리는 기능이 아니에요.');
  });

  it('참여자가 아니면 배포하거나 뺄 수 없어요', () => {
    land('theirs');
    expect(() => press('theirs')).toThrow('참여자만 배포할 수 있어요.');
  });

  it('합치지 않은 기능은 배포할 수 없어요', () => {
    expect(() => press('a')).toThrow('main에 합친 기능만 배포할 수 있어요.');
  });

  it('앱을 고르기 전에는 까닭을 알려요', () => {
    expect(find().blocked).toBeUndefined();
    database.run('DELETE FROM release_setting');
    expect(find().blocked).toContain('App Store Connect를 연결하고');
    land('a');
    expect(() => press('a')).toThrow('App Store Connect를 연결하고 앱을 골라야 배포할 수 있어요.');
  });

  it('열쇠의 내용은 어디에도 적지 않아요', async () => {
    const setting = await service.findSetting();
    expect(setting).toEqual({
      issuer: KEY.issuer,
      key: KEY.key,
      app: APPS[0],
      notes: '더 좋아졌어요.',
      exempt: true,
      apps: APPS,
      locked: undefined,
      org: undefined,
      server: undefined,
    });
    expect(JSON.stringify(database.all('SELECT * FROM release_setting'))).not.toContain(KEY.secret);
  });

  it('관리자가 아니면 고른 앱만 보여 주고 다른 앱과 issuer는 알리지 않아요', async () => {
    const apps = vi.spyOn(store, 'apps').mockResolvedValue([...APPS, { id: '2', name: '비밀 앱' }]);
    const seen = await acting.run({ member: minji }, () => service.findSetting());
    expect(seen).toEqual({
      key: KEY.key,
      app: APPS[0],
      notes: '더 좋아졌어요.',
      exempt: true,
      apps: APPS,
      locked: expect.stringContaining('배포를 설정할 수 있어요.'),
    });
    expect(apps).not.toHaveBeenCalled();
  });

  it('Mac의 답을 기다리는 사이에 관리자가 아니게 되면 배포를 설정하지 못하고 고른 앱만 봐요', async () => {
    const { id: member } = team.addMember({ name: '지민', roles: [], manages: true });
    vi.spyOn(store, 'apps').mockResolvedValue([...APPS, { id: '2', name: '비밀 앱' }]);
    const wanted = { app: '1', notes: '새로워요.', exempt: true };
    const changing = acting.run({ member }, () => service.change(wanted));
    const finding = acting.run({ member }, () => service.findSetting());
    team.editMember(member, { roles: [], manages: false });
    await expect(changing).rejects.toThrow('배포를 설정할 수 있어요.');
    const seen = await finding;
    expect(seen).toMatchObject({ notes: '더 좋아졌어요.', apps: APPS });
    expect(seen.issuer).toBeUndefined();
  });

  it('잘못 옮긴 ID는 Mac에 보내지 않고 어디가 틀렸는지 알려요', async () => {
    await expect(service.connect({ ...KEY, issuer: KEY.key })).rejects.toThrow(
      'Issuer ID의 형식이 맞지 않아요.',
    );
    await expect(service.connect({ ...KEY, key: 'AuthKey_ABC' })).rejects.toThrow(
      '키 ID의 형식이 맞지 않아요.',
    );
  });

  it('배포하는 동안에는 다른 앱으로 바꿀 수 없어요', async () => {
    land('a');
    press('a');
    await settle();
    vi.spyOn(store, 'apps').mockResolvedValue([...APPS, { id: '2', name: 'Cafe' }]);
    await expect(service.change({ app: '2', notes: '새로워요.', exempt: true })).rejects.toThrow(
      '진행 중인 배포가 끝난 뒤에 앱을 바꿔 주세요.',
    );
  });

  describe('앱의 서버', () => {
    const TOKEN = 'FlyV1 fm2_secret';
    const hold = (): Promise<unknown> => service.connectHost({ org: 'shop', token: TOKEN });

    it('앱보다 먼저 같은 커밋의 서버를 띄우고, 앱에 그 주소를 넣어요', async () => {
      await hold();
      land('a');
      press('a');
      await settle();
      expect(host.servings).toMatchObject([{ org: 'shop', commit: commit(1) }]);
      expect(host.servings[0].app).toMatch(/^app-[0-9a-f]{16}$/);
      expect(store.uploads).toMatchObject([{ commit: commit(1), server: URL }]);
      expect(await service.findSetting()).toMatchObject({ org: 'shop', server: URL });
    });

    it('앱에 적힌 구성대로 띄우고, 구성이 틀렸으면 올리지 않아요', async () => {
      await hold();
      host.hosting = JSON.stringify({
        why: '하루에 천 명쯤 써요.',
        dailyUsers: 1000,
        size: 'shared-cpu-2x',
        memoryMb: 1024,
        machines: 3,
        database: 'basic',
        storageGb: 1,
        trafficGb: 1,
      });
      land('a', true);
      press('a');
      await settle();
      const hosting = { size: 'shared-cpu-2x', memoryMb: 1024, machines: 3, postgres: 'basic' };
      expect(host.servings).toMatchObject([{ hosting }]);
      host.hosting = '{}';
      land('b', true);
      press('b');
      await settle();
      expect(host.servings).toHaveLength(1);
      expect(service.requests().get('b')?.text).toContain('앱의 서버 구성에 오류가 있어서');
    });

    it('서버를 띄우는 동안에도 돌고 있는 일로 봐요', async () => {
      await hold();
      let end = (): void => {};
      vi.spyOn(host, 'serve').mockImplementation(() => new Promise((resolve) => (end = () => resolve(URL))));
      land('a', true);
      press('a');
      await settle();
      expect(service.deploying()).toMatchObject({ requestId: 'a', name: '서버' });
      end();
      await settle();
      expect(service.deploying()).toBeUndefined();
    });

    it('서버를 띄우지 못하면 앱도 내지 않고, 다시 하면 이어서 내요', async () => {
      await hold();
      host.failure = new Error('서버가 답하지 않아요');
      land('a');
      press('a');
      await settle();
      expect(store.uploads).toEqual([]);
      expect(current()).toMatchObject({ stuck: true, text: '서버가 답하지 않아요' });
      service.retry();
      await settle();
      expect(host.servings).toHaveLength(1);
      expect(store.submissions).toHaveLength(1);
    });

    it('서버만 바뀐 기능은 심사 중이어도 바로 나가고, 먼저 합친 앱의 기능은 넣지 않아요', async () => {
      await hold();
      land('a');
      press('a');
      await settle();
      land('app');
      land('early', true);
      land('b', true);
      press('b');
      await settle();
      expect(host.servings[1]).toMatchObject({ commit: commit(4) });
      expect(store.uploads).toHaveLength(1);
      expect(find()).toMatchObject({
        current: { text: '심사 대기 중' },
        server: undefined,
        queue: [],
        past: [{ name: '서버', features: [{ requestId: 'early', carried: true }, { requestId: 'b' }] }],
      });
      expect(service.requests().get('b')).toMatchObject({ text: '서버에 배포했어요.', offered: false });
      expect(service.requests().get('app')).toMatchObject({ offered: true });
    });

    it('이미 나간 앱이 부르는 요청이 없어지면 서버를 올리지 않아요', async () => {
      await hold();
      land('a', true);
      press('a');
      await settle();
      host.apis.set(commit(2), apiOf('/bye'));
      land('b', true);
      press('b');
      await settle();
      expect(host.servings).toHaveLength(1);
      expect(find().server).toMatchObject({
        stuck: true,
        text: expect.stringContaining('GET /hello: 예전 버전의 앱이 쓰는 API가 없어졌어요') as string,
      });
      host.apis.set(commit(3), apiOf('/hello', '/bye'));
      land('fix', true);
      press('fix');
      await settle();
      expect(host.servings).toHaveLength(2);
    });

    it('서버의 코드가 그대로면 떠 있는 서버를 다시 띄우지 않아요', async () => {
      await hold();
      land('a', true);
      press('a');
      await settle();
      host.changed = false;
      land('app');
      press('app');
      await settle();
      expect(host.servings).toHaveLength(1);
      expect(store.uploads).toMatchObject([{ commit: commit(2), server: URL }]);
    });

    it('더 나중 서버가 떠 있으면 앱을 내면서 되돌리지 않아요', async () => {
      await hold();
      land('app');
      land('b', true);
      press('b');
      await settle();
      press('app');
      await settle();
      expect(host.servings).toHaveLength(1);
      expect(store.uploads).toMatchObject([{ commit: commit(1), server: URL }]);
    });

    it('앱의 배포가 멈춰 있어도 서버는 나가고, 멈춘 서버는 고친 것과 묶어 다시 나가요', async () => {
      await hold();
      vi.spyOn(store, 'upload').mockRejectedValueOnce(new Error('서명하지 못했어요'));
      land('a');
      press('a');
      await settle();
      host.failure = new Error('깨지는 곳이 있어요');
      land('b', true);
      press('b');
      await settle();
      expect(find()).toMatchObject({
        current: { stuck: true },
        server: { name: '서버', stuck: true, text: '깨지는 곳이 있어요', features: [{ requestId: 'b' }] },
      });
      expect(service.ends().at(-1)).toMatchObject({ name: '서버', problem: '깨지는 곳이 있어요' });
      land('fix', true);
      press('fix');
      await settle();
      expect(host.servings.at(-1)).toMatchObject({ commit: commit(3) });
      expect(find().past).toMatchObject([
        { name: '서버', features: [{ requestId: 'b' }, { requestId: 'fix' }] },
      ]);
    });

    it('App Store Connect 없이 Fly.io만 이어도 서버만 바뀐 기능은 배포해요', async () => {
      database.run('DELETE FROM release_setting');
      land('app');
      land('b', true);
      expect(() => press('b')).toThrow('Fly.io를 연결해야 배포할 수 있어요.');
      await hold();
      expect(find().blocked).toBeUndefined();
      expect(() => press('app')).toThrow('App Store Connect를 연결하고 앱을 골라야 배포할 수 있어요.');
      press('b');
      await settle();
      expect(host.servings).toHaveLength(1);
    });

    it('Mac이 꺼져 있으면 까닭을 알리고, 켜지면 서버를 띄워요', async () => {
      await hold();
      away = 'Mac을 켜요';
      land('b', true);
      press('b');
      await settle();
      expect(find().queueNote).toBe('Mac을 켜요');
      away = undefined;
      changes.next('shop');
      await settle();
      expect(host.servings).toHaveLength(1);
    });

    it.each([
      ['띄웠어도', async () => 'https://wrong.fly.dev'],
      ['띄우지 못했어도', () => Promise.reject(new Error('토큰이 달라요'))],
    ])(
      '첫 서버를 띄우는 사이에 조직을 바꾸면 앞의 조직에 %s 새 조직에 다시 띄운 뒤에 앱을 내요',
      async (_, ended) => {
        await hold();
        let end = (): void => {};
        vi.spyOn(host, 'serve').mockImplementationOnce(() =>
          new Promise<void>((resolve) => (end = resolve)).then(ended),
        );
        land('a');
        press('a');
        await settle();
        await service.connectHost({ org: 'other', token: TOKEN });
        end();
        await settle();
        expect(host.servings).toMatchObject([{ org: 'other', commit: commit(1) }]);
        expect(store.uploads).toMatchObject([{ server: URL }]);
        expect(await service.findSetting()).toMatchObject({ org: 'other', server: URL });
      },
    );

    it('토큰을 확인하는 사이에 첫 서버가 뜨거나 설정이 바뀌면, 조직은 옮기지 않고 설정은 덮지 않아요', async () => {
      const slowly = (org: string): [Promise<unknown>, () => void] => {
        let end = (): void => {};
        vi.spyOn(host, 'connect').mockImplementationOnce(() => new Promise((resolve) => (end = resolve)));
        return [service.connectHost({ org, token: TOKEN }), end];
      };
      const [first, endFirst] = slowly('shop');
      await service.change({ app: '1', notes: '그사이 고친 글', exempt: false });
      endFirst();
      await first;
      expect(await service.findSetting()).toMatchObject({ org: 'shop', notes: '그사이 고친 글' });
      const [second, endSecond] = slowly('other');
      land('b', true);
      press('b');
      await settle();
      endSecond();
      await expect(second).rejects.toThrow('조직을 바꿀 수 없어요');
      expect(await service.findSetting()).toMatchObject({ org: 'shop', server: URL });
    });

    it('토큰은 어디에도 적지 않고, 서버를 띄운 뒤에는 다른 조직으로 옮기지 못해요', async () => {
      await expect(service.connectHost({ org: 'https://fly.io', token: TOKEN })).rejects.toThrow(
        'Fly.io 조직 이름의 형식이 맞지 않아요.',
      );
      await hold();
      expect(JSON.stringify(database.all('SELECT * FROM release_setting'))).not.toContain(TOKEN);
      land('b', true);
      press('b');
      await settle();
      const [{ app }] = host.servings;
      await expect(service.connectHost({ org: 'other', token: TOKEN })).rejects.toThrow(
        '조직을 바꿀 수 없어요',
      );
      await hold();
      land('c', true);
      press('c');
      await settle();
      expect(host.servings[1].app).toBe(app);
    });
  });
});

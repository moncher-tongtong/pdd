import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { filter } from 'rxjs';
import type { Subscription } from 'rxjs';
import { FIRST_HOSTING, hostingOf, readServerPlan } from '../../utils/server-plan.util.js';
import { Place } from '../../place.js';
import { brokenCalls } from '../../utils/api-change.util.js';
import { isUuid } from '../../utils/check.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { acting, actor } from '../account/account.service.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { Landed } from '../request-build/entities/request-build.entity.js';
import { RequestBuildRepository } from '../request-build/interfaces/request-build-repository.interface.js';
import { RequestBuildService } from '../request-build/request-build.service.js';
import { LostCall, Mac } from '../runner/interfaces/mac.interface.js';
import { heldBy, notManager, TeamService } from '../team/team.service.js';
import {
  DRAFT_STATES,
  KEY_ID,
  ORG,
  OUT_STATES,
  PROCESS_SECONDS,
  RELEASE_LANES,
  RELEASE_SPECS,
  RETURNED,
  SETTLE_SECONDS,
  STATE_LABELS,
  WATCH_MILLISECONDS,
} from './constants/release.constant.js';
import type {
  Press,
  Release,
  ReleaseItem,
  ReleaseLane,
  ReleaseStage,
  ServerHost,
  StoreVersion,
} from './entities/release.entity.js';
import { AppHost } from './interfaces/app-host.interface.js';
import type { HostKey } from './interfaces/app-host.interface.js';
import { AppStore } from './interfaces/app-store.interface.js';
import type { StoreKey } from './interfaces/app-store.interface.js';
import { ReleaseRepository } from './interfaces/release-repository.interface.js';
import type { NewBuild } from './interfaces/release-repository.interface.js';
import type {
  CurrentRelease,
  ReleasedFeature,
  ReleaseEnd,
  ReleaseResponse,
  ReleaseSettingResponse,
  RequestRelease,
  StoreState,
} from './interfaces/release-response.interface.js';

const UNSET = '설정의 배포에서 App Store Connect를 연결하고 앱을 골라야 배포할 수 있어요.';
const UNHOSTED = '서버만 바뀐 기능이에요. 설정의 배포에서 Fly.io를 연결해야 배포할 수 있어요.';

/**
 * 합친 기능을 App Store 심사에 내요. App Store Connect는 버전을 한 번에 하나만 심사해서, 심사하는 동안 누른 것은 모아
 * 뒀다가 심사가 끝나면 한꺼번에 내요. 앱이 부르는 서버는 앱보다 먼저 띄우고, 서버만 바뀐 것은 심사를 기다리지 않고 바로
 * 내보내요.
 */
@Injectable()
export class ReleaseService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ReleaseService.name);
  private readonly closed = new AbortController();
  private readonly watching: Subscription;
  private timer?: NodeJS.Timeout;
  private isWorking = false;
  /** 일하는 사이에 또 볼 것이 생겼는지예요. */
  private isCalled = false;

  constructor(
    private readonly releaseRepository: ReleaseRepository,
    private readonly appStore: AppStore,
    private readonly appHost: AppHost,
    private readonly requestBuildRepository: RequestBuildRepository,
    private readonly featureRequestService: FeatureRequestService,
    private readonly teamService: TeamService,
    private readonly mac: Mac,
    private readonly place: Place,
    requestBuildService: RequestBuildService,
  ) {
    requestBuildService.landed.subscribe((requestId) => {
      if (this.featureRequestService.find(requestId).deployNow) this.enqueue(requestId);
    });
    this.watching = mac.changes.pipe(filter((project) => project === place.id)).subscribe(() => this.wake());
  }

  onApplicationBootstrap(): void {
    this.wake();
  }

  onModuleDestroy(): void {
    this.closed.abort();
    this.watching.unsubscribe();
    clearTimeout(this.timer);
  }

  find(): ReleaseResponse {
    const [current, server] = RELEASE_LANES.map((lane) => this.releaseRepository.current(lane));
    return {
      blocked: RELEASE_LANES.every((lane) => this.unset(lane)) ? UNSET : undefined,
      current: current && this.told(current),
      server: server && this.told(server),
      queue: this.releaseRepository.queue().map(({ requestId, at }) => ({
        requestId,
        label: this.featureRequestService.find(requestId).label,
        at,
        locked: this.locked(requestId, '배포 대기를 취소할'),
      })),
      queueNote: this.queueNote(),
      past: this.releaseRepository
        .list()
        .flatMap((release) =>
          release.releasedAt
            ? [{ name: nameOf(release), at: release.releasedAt, features: this.features(release.id) }]
            : [],
        )
        .toSorted((a, b) => b.at - a.at),
      store: this.store(),
    };
  }

  /** 합친 요청마다 배포가 어디까지 왔는지예요. 다시 확정해서 또 합쳤으면 마지막에 합친 것을 봐요. */
  requests(): Map<string, RequestRelease> {
    const queued = new Set(this.releaseRepository.queue().map(({ build }) => build));
    const releases = new Map(
      this.releaseRepository
        .list()
        .flatMap((release) => this.releaseRepository.items(release.id).map(({ build }) => [build, release])),
    );
    return new Map(
      this.requestBuildRepository
        .landed()
        .map(({ build, requestId, serverOnly }): [string, RequestRelease] => {
          const release = releases.get(build);
          if (release) return [requestId, { offered: false, queued: false, ...this.standing(release) }];
          const isQueued = queued.has(build);
          const locked = this.locked(requestId, isQueued ? '배포 대기를 취소할' : '배포할');
          return [
            requestId,
            {
              offered: !isQueued,
              queued: isQueued,
              blocked: locked ?? (isQueued ? undefined : this.unset(serverOnly ? 'server' : 'app')),
              text: isQueued ? '다음 배포를 기다리고 있어요.' : undefined,
              stuck: false,
            },
          ];
        }),
    );
  }

  /** 나갔거나 멈춰서 사람이 알아야 하는 배포예요. */
  ends(): ReleaseEnd[] {
    return this.releaseRepository.list().flatMap((release) => {
      const { id, problem, stagedAt, releasedAt } = release;
      const at = releasedAt ?? (problem ? stagedAt : undefined);
      if (!at) return [];
      return [
        { name: nameOf(release), problem, at, requests: this.releaseRepository.items(id).map(toRequest) },
      ];
    });
  }

  /**
   * 이은 Mac이 지금 하고 있는 배포예요.
   *
   * 배포는 취소할 수 없어서, 멈췄거나 Mac이 꺼져 있을 때까지 넣으면 다른 Mac에 이을 길이 없어요.
   */
  deploying(): { requestId: string; name: string; since: number } | undefined {
    if (this.mac.away(this.place.id)) return undefined;
    const release = RELEASE_LANES.map((lane) => this.releaseRepository.current(lane)).find(
      (current) =>
        current && !current.problem && (current.stage === 'serving' || current.stage === 'uploading'),
    );
    if (!release) return undefined;
    const [{ requestId }] = this.releaseRepository.items(release.id);
    return { requestId, name: nameOf(release), since: release.stagedAt };
  }

  /** 심사하는 것이 없거나 서버만 바뀌었으면 바로 내고, 아니면 심사가 끝날 때까지 기다리게 해요. */
  press(requestId: string): ReleaseResponse {
    this.featureRequestService.find(requestId);
    const standing = this.requests().get(requestId);
    if (!standing) throw new ConflictException('main에 합친 기능만 배포할 수 있어요.');
    if (!standing.offered)
      throw new ConflictException('이미 배포를 눌렀거나 다른 기능과 함께 배포된 기능이에요.');
    if (standing.blocked) throw new ConflictException(standing.blocked);
    this.enqueue(requestId, { member: actor(), roles: this.teamService.roles(actor()) });
    return this.find();
  }

  /** 아직 내지 않은 것을 빼요. */
  withdraw(requestId: string): ReleaseResponse {
    const item = this.releaseRepository.queue().find((queued) => queued.requestId === requestId);
    if (!item) throw new NotFoundException('배포를 기다리는 기능이 아니에요.');
    const locked = this.locked(requestId, '배포 대기를 취소할');
    if (locked) throw new ForbiddenException(locked);
    this.releaseRepository.dequeue(item.build);
    return this.find();
  }

  /** 멈춘 배포를 모두 다시 해요. 올린 앱이 그대로 쓸 만하면 심사에만 다시 내요. */
  retry(): ReleaseResponse {
    const stopped = RELEASE_LANES.flatMap((lane) => this.releaseRepository.current(lane) ?? []).filter(
      ({ problem }) => problem,
    );
    if (!stopped.length) throw new ConflictException('실패한 배포가 없어요.');
    const mine = stopped.filter((release) => !this.lockedRetry(release));
    if (!mine.length) throw new ForbiddenException(this.lockedRetry(stopped[0]));
    for (const release of mine) {
      const queue = this.queueOf(release.lane);
      if (queue.length) this.rebuild(release, queue);
      else if (release.stage === 'serving' || release.stage === 'uploading') this.restart(release, []);
      else this.releaseRepository.stage(release.id, 'processing');
    }
    this.wake();
    return this.find();
  }

  async findSetting(): Promise<ReleaseSettingResponse> {
    const { host, ...setting } = this.releaseRepository.setting() ?? { exempt: false };
    const found = { ...setting, org: host?.org, server: this.releaseRepository.server()?.url };
    const read = !setting.key || this.lockedSetting() ? { apps: [] } : await this.apps();
    // Mac의 답을 기다리는 사이에 관리자가 아니게 됐을 수도 있어요.
    const locked = this.lockedSetting();
    if (locked) return { ...found, issuer: undefined, apps: setting.app ? [setting.app] : [], locked };
    return { ...found, ...read };
  }

  /** 열쇠는 이은 Mac에만 두고, 여기에는 어느 열쇠인지만 적어요. */
  async connect(form: unknown): Promise<ReleaseSettingResponse> {
    const { issuer, key, secret } = this.managed<StoreKey>(form, 'key');
    if (!isUuid(issuer))
      throw new BadRequestException('Issuer ID의 형식이 맞지 않아요. App Store Connect에서 복사해 주세요.');
    if (!KEY_ID.test(key))
      throw new BadRequestException('키 ID의 형식이 맞지 않아요. App Store Connect에서 복사해 주세요.');
    try {
      await this.appStore.connect({ issuer, key, secret });
    } catch (error) {
      throw new ConflictException((error as Error).message);
    }
    const setting = this.releaseRepository.setting() ?? { exempt: false };
    this.releaseRepository.addSetting({ ...setting, issuer, key }, actor());
    this.wake();
    return this.findSetting();
  }

  /** 토큰은 이은 Mac에만 두고, 여기에는 어느 조직인지만 적어요. */
  async connectHost(form: unknown): Promise<ReleaseSettingResponse> {
    const { org, token } = this.managed<HostKey>(form, 'host');
    if (!ORG.test(org))
      throw new BadRequestException(
        'Fly.io 조직 이름의 형식이 맞지 않아요. 대시보드의 주소에서 fly.io/dashboard/ 뒤에 있는 이름을 복사해 주세요.',
      );
    this.isMoving(org);
    try {
      await this.appHost.connect({ org, token });
    } catch (error) {
      throw new ConflictException((error as Error).message);
    }
    // Mac의 답을 기다리는 사이에 첫 서버가 떴거나 다른 관리자가 설정을 바꿨을 수도 있어요.
    const isMoving = this.isMoving(org);
    const setting = this.releaseRepository.setting() ?? { exempt: false };
    const host = isMoving ? { org, app: `app-${randomBytes(8).toString('hex')}` } : setting.host;
    this.releaseRepository.addSetting({ ...setting, host }, actor());
    this.wake();
    return this.findSetting();
  }

  async change(form: unknown): Promise<ReleaseSettingResponse> {
    const wanted = this.managed<{ app: string; notes: string; exempt: boolean }>(form, 'setting');
    const found = await this.findSetting();
    const { apps, problem, locked } = found;
    if (locked) throw new ForbiddenException(locked);
    const setting = this.releaseRepository.setting();
    if (!setting?.key || problem)
      throw new ConflictException(problem ?? 'App Store Connect 키를 먼저 연결해 주세요.');
    const app = apps.find(({ id }) => id === wanted.app);
    if (!app) throw new ConflictException('연결한 App Store Connect 키로 배포할 수 없는 앱이에요.');
    if (setting.app && app.id !== setting.app.id && this.releaseRepository.current('app'))
      throw new ConflictException('진행 중인 배포가 끝난 뒤에 앱을 바꿔 주세요.');
    this.releaseRepository.addSetting(
      { ...setting, app, notes: wanted.notes, exempt: wanted.exempt },
      actor(),
    );
    this.wake();
    return { ...found, app, notes: wanted.notes, exempt: wanted.exempt };
  }

  /** 조직을 옮기는 것인지예요. 서버를 한 번 띄운 뒤에는 옮기지 못해서 까닭을 던져요. */
  private isMoving(org: string): boolean {
    const isMoving = this.releaseRepository.setting()?.host?.org !== org;
    if (isMoving && this.releaseRepository.server())
      throw new ConflictException(
        '앱이 지금 Fly.io 조직에 배포한 서버를 쓰고 있어서 조직을 바꿀 수 없어요. 토큰만 새로 연결할 수 있어요.',
      );
    return isMoving;
  }

  private async apps(): Promise<Pick<ReleaseSettingResponse, 'apps' | 'problem'>> {
    try {
      return { apps: await this.appStore.apps() };
    } catch (error) {
      return { apps: [], problem: (error as Error).message };
    }
  }

  private lockedSetting(): string | undefined {
    return notManager(this.teamService.find(), '배포를 설정할');
  }

  private managed<Form>(form: unknown, name: string): Form {
    const locked = this.lockedSetting();
    if (locked) throw new ForbiddenException(locked);
    const filled = tidied(form);
    const errors = shapeErrors(filled, RELEASE_SPECS, name, '$');
    if (errors.length) throw new BadRequestException(errors);
    return filled as Form;
  }

  private enqueue(requestId: string, press?: Pick<Press, 'member' | 'roles'>): void {
    const made = this.requestBuildRepository.landed().findLast((landed) => landed.requestId === requestId)!;
    this.releaseRepository.enqueue(made, press);
    const lane = laneOf(made);
    const release = this.releaseRepository.current(lane);
    // 멈춘 까닭을 고친 기능일 수 있어서, 멈춘 배포와 묶어 바로 다시 내요.
    if (release?.problem) this.rebuild(release, this.queueOf(lane));
    this.wake();
  }

  /** 다음 배포를 기다리는 것 가운데 앱이나 서버의 것이에요. */
  private queueOf(lane: ReleaseLane): ReleaseItem[] {
    const lanes = new Map(this.requestBuildRepository.landed().map((made) => [made.build, laneOf(made)]));
    return this.releaseRepository.queue().filter(({ build }) => lanes.get(build) === lane);
  }

  private rebuild(release: Release, queue: ReleaseItem[]): void {
    const { commit, items } = this.packed(release.lane, [
      ...queue,
      ...this.releaseRepository.items(release.id),
    ]);
    this.restart({ ...release, commit }, items);
  }

  private restart({ id, lane, version, commit }: Release, items: Landed[]): void {
    this.releaseRepository.restart(id, { version, commit, build: buildFor(lane) }, items);
  }

  /**
   * 가장 나중에 합친 것의 커밋에는 그보다 먼저 합친 것도 들어 있어서, 누르지 않았어도 함께 나가는 것으로 봐요. 서버만
   * 내보내면 앱이 바뀐 것은 아직 나가지 않아요.
   */
  private packed(lane: ReleaseLane, wanted: ReleaseItem[]): { commit: string; items: Landed[] } {
    const builds = new Set(wanted.map(({ build }) => build));
    const landed = this.requestBuildRepository.landed();
    const last = landed.findLastIndex(({ build }) => builds.has(build));
    const out = new Set(
      this.releaseRepository.list().flatMap(({ id }) => this.releaseRepository.items(id).map(toBuild)),
    );
    return {
      commit: landed[last].head,
      items: landed
        .slice(0, last + 1)
        .filter((made) => !out.has(made.build) && (lane === 'app' || made.serverOnly)),
    };
  }

  /** 볼 것이 생겼으니 지금 봐요. 일하고 있으면 마치고 다시 봐요. */
  private wake(): void {
    clearTimeout(this.timer);
    this.isCalled = true;
    if (!this.isWorking) acting.exit(() => void this.work());
  }

  /** 더 할 일이 없을 때까지 하고, 기다리는 것이 있으면 조금 뒤에 다시 봐요. */
  private async work(): Promise<void> {
    this.isWorking = true;
    try {
      while (this.isCalled && !this.closed.signal.aborted) {
        this.isCalled = false;
        if (await this.advance()) this.isCalled = true;
      }
    } catch (error) {
      if (!this.closed.signal.aborted) this.logger.error('배포를 계속하지 못했어요.', (error as Error).stack);
    }
    this.isWorking = false;
    if (!this.closed.signal.aborted) this.timer = setTimeout(() => this.wake(), WATCH_MILLISECONDS).unref();
  }

  /** 할 수 있는 일을 하나 하고, 바로 이어서 할 일이 있는지 돌려줘요. */
  private async advance(): Promise<boolean> {
    if (this.mac.away(this.place.id)) return false;
    return (await this.advanceServer()) || (await this.advanceApp());
  }

  private async advanceServer(): Promise<boolean> {
    if (this.unset('server')) return false;
    const release = this.releaseRepository.current('server');
    if (release) return !release.problem && this.serve(release);
    const queue = this.queueOf('server');
    if (!queue.length) return false;
    const { commit, items } = this.packed('server', queue);
    this.releaseRepository.start({ lane: 'server', version: '', build: '', commit }, items);
    return true;
  }

  private async advanceApp(): Promise<boolean> {
    const app = this.releaseRepository.setting()?.app;
    if (!app) return false;
    const release = this.releaseRepository.current('app');
    if (release && release.stage !== 'reviewing') {
      if (release.problem) return false;
      if (release.stage === 'serving') return this.serve(release);
      return release.stage === 'uploading' ? this.upload(release, app.id) : this.submit(release, app.id);
    }
    if (!release && !this.queueOf('app').length) return false;
    const versions = await this.look(app.id);
    if (!versions) return false;
    return release ? this.follow(release.id, versions) : this.begin(versions);
  }

  /** 이 배포의 커밋까지 든 서버를 띄워요. Fly.io를 잇지 않았으면 서버는 두고 앱만 내요. */
  private async serve({ id, lane, commit }: Release): Promise<boolean> {
    const host = this.releaseRepository.setting()?.host;
    try {
      if (host && !this.isServed(commit)) await this.replaceServer(host, commit);
    } catch (error) {
      return this.stopped(id, 'serving', this.isMoved(host) ? new LostCall() : (error as Error));
    }
    if (lane === 'server') this.releaseRepository.release(id);
    else this.releaseRepository.stage(id, 'uploading');
    return true;
  }

  private async replaceServer(host: ServerHost, commit: string): Promise<void> {
    const { signal } = this.closed;
    const before = this.releaseRepository.server();
    const {
      api,
      changed,
      hosting: written,
    } = await this.appHost.inspect({ commit, since: before?.commit }, signal);
    const broken = before ? brokenCalls(before.api, api) : [];
    if (broken.length)
      throw new Error(
        `새 서버를 쓰면 이미 배포한 앱에서 작동하지 않는 곳이 생겨서 서버를 배포하지 않았어요. 예전 버전의 앱도 작동하게 고친 뒤 다시 배포해 주세요.\n${broken.join('\n')}`,
      );
    const { plan, errors } = readServerPlan(written);
    if (written !== null && !plan)
      throw new Error(`앱의 서버 구성에 오류가 있어서 서버를 배포하지 않았어요.\n${errors.join('\n')}`);
    const hosting = plan ? hostingOf(plan) : FIRST_HOSTING;
    const url =
      before && !changed ? before.url : await this.appHost.serve({ ...host, commit, hosting }, signal);
    signal.throwIfAborted();
    if (this.isMoved(host)) throw new LostCall();
    this.releaseRepository.addServer({ commit, url, api });
  }

  /** 첫 서버를 띄우는 사이에 조직을 바꿨는지예요. 앱에 주소를 넣은 뒤에는 옮기지 못해서, 그 전에 새 조직에 다시 띄워요. */
  private isMoved(host?: ServerHost): boolean {
    return this.releaseRepository.setting()?.host?.app !== host?.app;
  }

  /** 떠 있는 서버에 이 커밋이 들어 있는지예요. 더 나중 것이 떠 있으면 되돌리지 않아요. */
  private isServed(commit: string): boolean {
    const heads = this.requestBuildRepository.landed().map(({ head }) => head);
    const server = this.releaseRepository.server();
    return server !== undefined && heads.lastIndexOf(server.commit) >= heads.lastIndexOf(commit);
  }

  private async look(app: string): Promise<StoreVersion[] | undefined> {
    const at = Date.now() / 1000;
    try {
      const versions = await this.appStore.versions(app);
      this.closed.signal.throwIfAborted();
      this.releaseRepository.keepLook({ at, versions });
      return versions;
    } catch (error) {
      this.closed.signal.throwIfAborted();
      const { versions = [] } = this.releaseRepository.look() ?? {};
      this.releaseRepository.keepLook({ at, versions, problem: (error as Error).message });
      return undefined;
    }
  }

  private begin(versions: StoreVersion[]): boolean {
    const queue = this.queueOf('app');
    if (!queue.length || versions.some(isFlying)) return false;
    const { commit, items } = this.packed('app', queue);
    const made: NewBuild = { lane: 'app', version: nextVersion(versions), commit, build: buildFor('app') };
    this.releaseRepository.start(made, items);
    return true;
  }

  /** 심사에 낸 버전이 나갔거나 돌아왔는지 봐요. App Store Connect에서 직접 다시 제출한 것도 따라가요. */
  private follow(id: number, versions: StoreVersion[]): boolean {
    const release = this.releaseRepository.current('app');
    // 보는 사이에 사람이 다시 제출했으면 앞의 상태예요.
    if (release?.id !== id || release.stage !== 'reviewing') return true;
    const { version, stagedAt, problem } = release;
    const state = versions.find((found) => found.version === version)?.state;
    if (state && OUT_STATES.includes(state)) {
      this.releaseRepository.release(id);
      return true;
    }
    if (state && isFlying({ version, state })) {
      if (problem) this.releaseRepository.stage(id, 'reviewing');
      return false;
    }
    if (problem || Date.now() / 1000 - stagedAt < SETTLE_SECONDS) return false;
    const why = state
      ? (RETURNED[state] ?? RETURNED.DEVELOPER_REJECTED)
      : 'App Store Connect에서 이 버전이 없어졌어요. 다시 제출하면 같은 버전을 새로 만들어서 제출해요.';
    this.releaseRepository.stage(id, state === 'INVALID_BINARY' ? 'uploading' : 'reviewing', why);
    return false;
  }

  private async upload({ id, version, build, commit }: Release, app: string): Promise<boolean> {
    const server = this.releaseRepository.setting()?.host && this.releaseRepository.server()?.url;
    try {
      await this.appStore.upload({ app, version, build, commit, server }, this.closed.signal);
    } catch (error) {
      return this.stopped(id, 'uploading', error as Error);
    }
    this.releaseRepository.stage(id, 'processing');
    return true;
  }

  private async submit({ id, version, build, stagedAt }: Release, app: string): Promise<boolean> {
    const { notes, exempt } = this.releaseRepository.setting()!;
    try {
      const answer = await this.appStore.submit(
        { app, version, build, notes: notes!, exempt },
        this.closed.signal,
      );
      if (answer === 'submitted') this.releaseRepository.stage(id, 'reviewing');
      else if (answer === 'broken') this.releaseRepository.stage(id, 'uploading', RETURNED.INVALID_BINARY);
      else if (Date.now() / 1000 - stagedAt > PROCESS_SECONDS)
        this.releaseRepository.stage(
          id,
          'uploading',
          '업로드한 빌드가 App Store Connect에 나오지 않아요. Apple이 개발자 계정에 보낸 메일을 확인해 주세요.',
        );
      return answer === 'submitted';
    } catch (error) {
      return this.stopped(id, 'processing', error as Error);
    }
  }

  /** 끊긴 일은 바로 다시 하고, 하지 못한 일은 까닭을 적고 사람을 기다려요. */
  private stopped(id: number, stage: ReleaseStage, error: Error): boolean {
    this.closed.signal.throwIfAborted();
    if (error instanceof LostCall) return true;
    this.releaseRepository.stage(id, stage, error.message);
    return false;
  }

  private told(release: Release): CurrentRelease {
    const { id, stagedAt } = release;
    return {
      name: nameOf(release),
      ...this.standing(release),
      since: stagedAt,
      features: this.features(id),
      locked: this.lockedRetry(release),
    };
  }

  /** 배포 하나가 지금 어떤지예요. */
  private standing({ lane, version, stage, stagedAt, problem, releasedAt }: Release): {
    text: string;
    stuck: boolean;
    since?: number;
  } {
    if (releasedAt) {
      const text = lane === 'server' ? '서버에 배포했어요.' : `${version} 버전으로 App Store에 출시됐어요.`;
      return { text, stuck: false };
    }
    if (problem) return { text: problem, stuck: true };
    const { state } =
      this.releaseRepository.look()?.versions.find((found) => found.version === version) ?? {};
    const away = this.mac.away(this.place.id);
    const text = {
      serving:
        away ??
        (lane === 'server' ? '새 서버를 배포하고 있어요.' : '앱을 제출하기 전에 새 서버를 배포하고 있어요.'),
      uploading: away ?? '앱을 빌드해서 App Store Connect에 업로드하고 있어요.',
      processing: away ?? '업로드한 빌드를 Apple이 처리하고 있어요.',
      reviewing: state && isFlying({ version, state }) ? labelOf(state) : '심사에 제출했어요.',
    }[stage];
    return { text, stuck: false, since: stagedAt };
  }

  /** 아직 이 배포를 할 수 없는 까닭이에요. */
  private unset(lane: ReleaseLane): string | undefined {
    const { app, host } = this.releaseRepository.setting() ?? {};
    if (lane === 'app') return app ? undefined : UNSET;
    return host ? undefined : UNHOSTED;
  }

  private queueNote(): string | undefined {
    if (this.queueOf('app').length) return this.unset('app') ? undefined : this.appQueueNote();
    if (!this.queueOf('server').length) return undefined;
    return (
      this.unset('server') ?? this.mac.away(this.place.id) ?? '진행 중인 배포가 끝나면 바로 서버에 배포해요.'
    );
  }

  private appQueueNote(): string {
    const release = this.releaseRepository.current('app');
    if (release)
      return release.problem
        ? `배포하지 못한 ${release.version} 버전을 다시 제출할 때 함께 제출해요.`
        : `${release.version} 버전의 심사가 끝나면 모아서 바로 제출해요.`;
    const away = this.mac.away(this.place.id);
    if (away) return away;
    const { versions = [], problem } = this.releaseRepository.look() ?? {};
    const flying = versions.find(isFlying);
    if (problem) return problem;
    return flying
      ? `App Store Connect에서 직접 제출한 ${flying.version} 버전의 심사가 끝나면 바로 제출해요.`
      : '곧 제출해요.';
  }

  private store(): StoreState | undefined {
    const look = this.releaseRepository.look();
    if (!look) return undefined;
    const { at, versions, problem } = look;
    const newest = versions.toSorted((a, b) => compared(b.version, a.version))[0];
    const text = newest ? `${newest.version} ${labelOf(newest.state)}` : '아직 버전이 없어요';
    return { at, text, problem };
  }

  private features(release: number): ReleasedFeature[] {
    return this.releaseRepository.items(release).map(({ requestId, carried }) => ({
      requestId,
      label: this.featureRequestService.find(requestId).label,
      carried,
    }));
  }

  private locked(requestId: string, what: string): string | undefined {
    const { participants } = this.featureRequestService.find(requestId);
    const team = this.teamService.find();
    return heldBy(participants, team).includes(team.me) ? undefined : `참여자만 ${what} 수 있어요.`;
  }

  /** 열쇠가 틀린 것처럼 관리자만 고칠 수 있는 까닭으로도 멈춰요. */
  private lockedRetry({ id }: Release): string | undefined {
    const team = this.teamService.find();
    if (!notManager(team, '다시 제출할')) return undefined;
    const isMine = this.releaseRepository.items(id).some(({ requestId }) => !this.locked(requestId, ''));
    return isMine ? undefined : '이 배포에 들어 있는 기능의 참여자와 관리자만 다시 배포할 수 있어요.';
  }
}

const laneOf = ({ serverOnly }: Landed): ReleaseLane => (serverOnly ? 'server' : 'app');
const nameOf = ({ lane, version }: Release): string => (lane === 'server' ? '서버' : `${version} 버전`);
const toBuild = ({ build }: ReleaseItem): number => build;
const toRequest = ({ requestId }: ReleaseItem): string => requestId;

/** 모르는 상태도 심사 중으로 봐서, Apple이 상태를 더해도 겹쳐 내지 않아요. */
const isFlying = ({ state }: StoreVersion): boolean =>
  !OUT_STATES.includes(state) && !DRAFT_STATES.includes(state) && !(state in RETURNED);

const labelOf = (state: string): string => STATE_LABELS[state] ?? state;

const compared = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

/** 내다 만 버전이 있으면 그것을, 없으면 나간 것의 가운데 수를 하나 올린 것을 써요. */
function nextVersion(versions: StoreVersion[]): string {
  const [out, draft] = [true, false].map((isOut) =>
    versions
      .filter(({ state }) => OUT_STATES.includes(state) === isOut)
      .map(({ version }) => version)
      .toSorted(compared)
      .at(-1),
  );
  if (draft) return draft;
  if (!out) return '1.0.0';
  const [major, minor = 0, ...rest] = out.split('.').map(Number);
  return [major, minor + 1, ...rest.map(() => 0)].join('.');
}

/** `2026.1225.93005`처럼 때마다 커지는 수예요. Apple은 이미 받은 번호를 다시 받지 않아요. 서버에는 붙이지 않아요. */
function buildFor(lane: ReleaseLane): string {
  if (lane === 'server') return '';
  const now = new Date();
  return [
    now.getUTCFullYear(),
    (now.getUTCMonth() + 1) * 100 + now.getUTCDate(),
    now.getUTCHours() * 10000 + now.getUTCMinutes() * 100 + now.getUTCSeconds(),
  ].join('.');
}

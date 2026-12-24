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
import { Place } from '../../place.js';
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
  OUT_STATES,
  PROCESS_SECONDS,
  RELEASE_SPECS,
  RETURNED,
  SETTLE_SECONDS,
  STATE_LABELS,
  WATCH_MILLISECONDS,
} from './constants/release.constant.js';
import type { Release, ReleaseItem, StoreVersion } from './entities/release.entity.js';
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

const UNSET = '설정의 배포에서 App Store Connect를 이어야 배포할 수 있어요.';

/**
 * 합친 기능을 App Store 심사에 내요. App Store Connect는 버전을 한 번에 하나만 심사해서, 심사하는 동안 누른 것은 모아
 * 뒀다가 심사가 끝나면 한꺼번에 내요.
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
    const release = this.releaseRepository.current();
    const isSet = this.releaseRepository.setting()?.app !== undefined;
    return {
      blocked: isSet ? undefined : UNSET,
      current: release && this.told(release),
      queue: this.releaseRepository.queue().map(({ requestId, at }) => ({
        requestId,
        label: this.featureRequestService.find(requestId).label,
        at,
        locked: this.locked(requestId, '뺄'),
      })),
      queueNote: isSet && this.releaseRepository.queue().length ? this.queueNote(release) : undefined,
      past: this.releaseRepository
        .list()
        .flatMap(({ id, version, releasedAt }) =>
          releasedAt ? [{ version, at: releasedAt, features: this.features(id) }] : [],
        )
        .toReversed(),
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
    const isSet = this.releaseRepository.setting()?.app !== undefined;
    return new Map(
      this.requestBuildRepository.landed().map(({ build, requestId }): [string, RequestRelease] => {
        const release = releases.get(build);
        if (release) return [requestId, { offered: false, queued: false, ...this.standing(release) }];
        const isQueued = queued.has(build);
        const locked = this.locked(requestId, isQueued ? '뺄' : '배포할');
        return [
          requestId,
          {
            offered: !isQueued,
            queued: isQueued,
            blocked: locked ?? (isSet || isQueued ? undefined : UNSET),
            text: isQueued ? '다음 배포를 기다려요.' : undefined,
            stuck: false,
          },
        ];
      }),
    );
  }

  /** 나갔거나 멈춰서 사람이 알아야 하는 배포예요. */
  ends(): ReleaseEnd[] {
    return this.releaseRepository.list().flatMap(({ id, version, problem, stagedAt, releasedAt }) => {
      const at = releasedAt ?? (problem ? stagedAt : undefined);
      if (!at) return [];
      return [{ version, problem, at, requests: this.releaseRepository.items(id).map(toRequest) }];
    });
  }

  /** 심사하는 것이 없으면 바로 내고, 있으면 끝날 때까지 기다리게 해요. */
  press(requestId: string): ReleaseResponse {
    this.featureRequestService.find(requestId);
    const standing = this.requests().get(requestId);
    if (!standing) throw new ConflictException('main에 합친 기능만 배포할 수 있어요.');
    if (!standing.offered) throw new ConflictException('이미 배포를 눌렀거나 함께 나간 기능이에요.');
    if (standing.blocked) throw new ConflictException(standing.blocked);
    this.enqueue(requestId, actor());
    return this.find();
  }

  /** 아직 내지 않은 것을 빼요. */
  withdraw(requestId: string): ReleaseResponse {
    const item = this.releaseRepository.queue().find((queued) => queued.requestId === requestId);
    if (!item) throw new NotFoundException('배포를 기다리는 기능이 아니에요.');
    const locked = this.locked(requestId, '뺄');
    if (locked) throw new ForbiddenException(locked);
    this.releaseRepository.dequeue(item.build);
    return this.find();
  }

  /** 멈춘 배포를 다시 제출해요. 올린 앱이 그대로 쓸 만하면 심사에만 다시 내요. */
  retry(): ReleaseResponse {
    const release = this.releaseRepository.current();
    if (!release?.problem) throw new ConflictException('멈춘 배포가 없어요.');
    const locked = this.lockedRetry(release);
    if (locked) throw new ForbiddenException(locked);
    const queue = this.releaseRepository.queue();
    if (queue.length) this.rebuild(release, queue);
    else if (release.stage === 'uploading')
      this.releaseRepository.restart(release.id, { ...release, build: buildNumber(new Date()) }, []);
    else this.releaseRepository.stage(release.id, 'processing');
    this.wake();
    return this.find();
  }

  async findSetting(): Promise<ReleaseSettingResponse> {
    const setting = this.releaseRepository.setting();
    const locked = notManager(this.teamService.find(), '배포를 설정할');
    if (!setting) return { exempt: false, apps: [], locked };
    try {
      return { ...setting, apps: await this.appStore.apps(), locked };
    } catch (error) {
      return { ...setting, apps: [], problem: (error as Error).message, locked };
    }
  }

  /** 열쇠는 이은 Mac에만 두고, 여기에는 어느 열쇠인지만 적어요. */
  async connect(form: unknown): Promise<ReleaseSettingResponse> {
    const { issuer, key, secret } = this.managed<StoreKey>(form, 'key');
    if (!isUuid(issuer))
      throw new BadRequestException('Issuer ID는 UUID예요. App Store Connect에서 복사해요.');
    if (!KEY_ID.test(key))
      throw new BadRequestException('열쇠 ID는 대문자와 숫자예요. App Store Connect에서 복사해요.');
    try {
      await this.appStore.connect({ issuer, key, secret });
    } catch (error) {
      throw new ConflictException((error as Error).message);
    }
    const { app, notes, exempt = false } = this.releaseRepository.setting() ?? {};
    this.releaseRepository.addSetting({ issuer, key, app, notes, exempt }, actor());
    this.wake();
    return this.findSetting();
  }

  async change(form: unknown): Promise<ReleaseSettingResponse> {
    const wanted = this.managed<{ app: string; notes: string; exempt: boolean }>(form, 'setting');
    const { apps, problem } = await this.findSetting();
    const setting = this.releaseRepository.setting();
    if (!setting || problem) throw new ConflictException(problem ?? '열쇠부터 이어야 해요.');
    const app = apps.find(({ id }) => id === wanted.app);
    if (!app) throw new ConflictException('이은 열쇠로 배포할 수 없는 앱이에요.');
    if (setting.app && app.id !== setting.app.id && this.releaseRepository.current())
      throw new ConflictException('하고 있는 배포가 끝난 뒤에 앱을 바꿔요.');
    this.releaseRepository.addSetting(
      { ...setting, app, notes: wanted.notes, exempt: wanted.exempt },
      actor(),
    );
    this.wake();
    return { ...this.releaseRepository.setting()!, apps };
  }

  private managed<Form>(form: unknown, name: string): Form {
    const locked = notManager(this.teamService.find(), '배포를 설정할');
    if (locked) throw new ForbiddenException(locked);
    const filled = tidied(form);
    const errors = shapeErrors(filled, RELEASE_SPECS, name, '$');
    if (errors.length) throw new BadRequestException(errors);
    return filled as Form;
  }

  private enqueue(requestId: string, author?: string): void {
    const { build } = this.requestBuildRepository.landed().findLast((made) => made.requestId === requestId)!;
    this.releaseRepository.enqueue({ build, requestId }, author);
    const release = this.releaseRepository.current();
    // 반려된 것을 고친 기능일 수 있어서, 멈춘 배포와 묶어 바로 다시 내요.
    if (release?.problem) this.rebuild(release, this.releaseRepository.queue());
    this.wake();
  }

  private rebuild(release: Release, queue: ReleaseItem[]): void {
    const { commit, items } = this.packed([...queue, ...this.releaseRepository.items(release.id)]);
    const { version } = release;
    this.releaseRepository.restart(release.id, { version, commit, build: buildNumber(new Date()) }, items);
  }

  /** 가장 나중에 합친 것의 커밋에는 그보다 먼저 합친 것도 들어 있어서, 누르지 않았어도 함께 나가는 것으로 봐요. */
  private packed(wanted: Pick<ReleaseItem, 'build'>[]): { commit: string; items: Landed[] } {
    const builds = new Set(wanted.map(({ build }) => build));
    const landed = this.requestBuildRepository.landed();
    const last = landed.findLastIndex(({ build }) => builds.has(build));
    const out = new Set(
      this.releaseRepository.list().flatMap(({ id }) => this.releaseRepository.items(id).map(toBuild)),
    );
    return {
      commit: landed[last].head,
      items: landed.slice(0, last + 1).filter(({ build }) => !out.has(build)),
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
      if (!this.closed.signal.aborted)
        this.logger.error('배포를 이어 가지 못했어요.', (error as Error).stack);
    }
    this.isWorking = false;
    if (!this.closed.signal.aborted) this.timer = setTimeout(() => this.wake(), WATCH_MILLISECONDS).unref();
  }

  /** 할 수 있는 일을 하나 하고, 바로 이어서 할 일이 있는지 돌려줘요. */
  private async advance(): Promise<boolean> {
    const app = this.releaseRepository.setting()?.app;
    if (!app || this.mac.away(this.place.id)) return false;
    const release = this.releaseRepository.current();
    if (release && release.stage !== 'reviewing') {
      if (release.problem) return false;
      return release.stage === 'uploading' ? this.upload(release, app.id) : this.submit(release, app.id);
    }
    if (!release && !this.releaseRepository.queue().length) return false;
    const versions = await this.look(app.id);
    if (!versions) return false;
    return release ? this.follow(release.id, versions) : this.begin(versions);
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
    const queue = this.releaseRepository.queue();
    if (!queue.length || versions.some(isFlying)) return false;
    const { commit, items } = this.packed(queue);
    const made: NewBuild = { version: nextVersion(versions), commit, build: buildNumber(new Date()) };
    this.releaseRepository.start(made, items);
    return true;
  }

  /** 심사에 낸 버전이 나갔거나 돌아왔는지 봐요. App Store Connect에서 직접 다시 제출한 것도 따라가요. */
  private follow(id: number, versions: StoreVersion[]): boolean {
    const release = this.releaseRepository.current();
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
      : 'App Store Connect에서 이 버전이 없어졌어요. 다시 제출하면 새로 만들어요.';
    this.releaseRepository.stage(id, state === 'INVALID_BINARY' ? 'uploading' : 'reviewing', why);
    return false;
  }

  private async upload({ id, version, build, commit }: Release, app: string): Promise<boolean> {
    try {
      await this.appStore.upload({ app, version, build, commit }, this.closed.signal);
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
          '올린 빌드가 App Store Connect에 나오지 않아요. Apple이 개발자 계정에 보낸 메일을 봐요.',
        );
      return answer === 'submitted';
    } catch (error) {
      return this.stopped(id, 'processing', error as Error);
    }
  }

  /** 끊긴 일은 바로 다시 하고, 하지 못한 일은 까닭을 적고 사람을 기다려요. */
  private stopped(id: number, stage: 'uploading' | 'processing', error: Error): boolean {
    this.closed.signal.throwIfAborted();
    if (error instanceof LostCall) return true;
    this.releaseRepository.stage(id, stage, error.message);
    return false;
  }

  private told(release: Release): CurrentRelease {
    const { id, version, stagedAt } = release;
    return {
      version,
      ...this.standing(release),
      since: stagedAt,
      features: this.features(id),
      locked: this.lockedRetry(release),
    };
  }

  /** 배포 하나가 지금 어떤지예요. */
  private standing({ version, stage, stagedAt, problem, releasedAt }: Release): {
    text: string;
    stuck: boolean;
    since?: number;
  } {
    if (releasedAt) return { text: `${version} 버전으로 App Store에 나갔어요.`, stuck: false };
    if (problem) return { text: problem, stuck: true };
    const { state } =
      this.releaseRepository.look()?.versions.find((found) => found.version === version) ?? {};
    const text = {
      uploading: this.mac.away(this.place.id) ?? '앱을 빌드해서 App Store Connect에 올려요.',
      processing: this.mac.away(this.place.id) ?? 'Apple이 올린 빌드를 처리하기를 기다려요.',
      reviewing: state && isFlying({ version, state }) ? labelOf(state) : '심사에 냈어요.',
    }[stage];
    return { text, stuck: false, since: stagedAt };
  }

  private queueNote(release?: Release): string {
    if (release)
      return release.problem
        ? `멈춘 ${release.version} 버전을 다시 제출할 때 함께 내요.`
        : `${release.version} 버전의 심사가 끝나면 모아서 바로 제출해요.`;
    const away = this.mac.away(this.place.id);
    if (away) return away;
    const { versions = [], problem } = this.releaseRepository.look() ?? {};
    const flying = versions.find(isFlying);
    if (problem) return problem;
    return flying
      ? `App Store Connect에서 직접 낸 ${flying.version} 버전의 심사가 끝나면 바로 제출해요.`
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
    return isMine ? undefined : '함께 나가는 기능의 참여자와 관리자만 다시 제출할 수 있어요.';
  }
}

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

/** `2026.1225.93005`처럼 때마다 커지는 수예요. Apple은 이미 받은 번호를 다시 받지 않아요. */
const buildNumber = (now: Date): string =>
  [
    now.getUTCFullYear(),
    (now.getUTCMonth() + 1) * 100 + now.getUTCDate(),
    now.getUTCHours() * 10000 + now.getUTCMinutes() * 100 + now.getUTCSeconds(),
  ].join('.');

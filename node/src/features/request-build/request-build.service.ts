import { ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { jsonSchema, shapeErrors, tidied } from '../../utils/shape.util.js';
import { isSamePlan, readServerPlan, SERVER_PLAN_GUIDE } from '../../utils/server-plan.util.js';
import type { ServerPlan } from '../../utils/server-plan.util.js';
import { Place } from '../../place.js';
import { acting } from '../account/account.service.js';
import { AgentService } from '../agent/agent.service.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import type { CodeStructure } from '../code-structure/entities/code-structure.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { ProductDefinition } from '../product-definition/entities/product-definition.entity.js';
import type { Prd, PrdAsk } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdRepository } from '../request-prd/interfaces/request-prd-repository.interface.js';
import { screenRules } from '../request-prd/request-prd.service.js';
import { LostCall, Mac } from '../runner/interfaces/mac.interface.js';
import { heldBy, TeamService } from '../team/team.service.js';
import type { BuildTaskKind, Task } from '../task/entities/task.entity.js';
import { TaskService } from '../task/task.service.js';
import { BUILD_DECISIONS, BUILD_SPECS, MAX_REWORKS } from './constants/request-build.constant.js';
import type { Build, BuildOutcome, BuildStep, FileChange, Made } from './entities/request-build.entity.js';
import { AppWorkspace, branchOf, SERVER_PLAN_FILE } from './interfaces/app-workspace.interface.js';
import type { MappedCopy } from './interfaces/app-workspace.interface.js';
import { pullText } from './request-build-pull.js';
import { RequestBuildRepository } from './interfaces/request-build-repository.interface.js';
import type {
  BuildChanges,
  MergeForm,
  RequestBuildResponse,
} from './interfaces/request-build-response.interface.js';

const SCHEMA = jsonSchema(BUILD_SPECS, 'outcome');

/** 사람이 취소해서 멈춘 것이에요. 서버가 꺼져서 멈춘 것과 갈라요. */
const CANCELED = new Error('사람이 취소했어요.');
/** 다른 Mac에 이어서, 앞의 Mac을 기다리던 것을 끊은 것이에요. */
const MOVED = new Error('다른 Mac으로 옮겨서 처음부터 다시 만들어요.');

type Doing = Pick<BuildStep, 'kind' | 'text'>;

const WAITING: Doing = { kind: 'stage', text: '앞의 요청을 마치기를 기다려요.' };
const CANCELING: Doing = { kind: 'stage', text: '하던 일을 취소하고 있어요.' };

interface Running extends Build {
  /** 처음 시킬 때 골라요. 그 뒤에 다시 고르더라도 시작한 에이전트가 마쳐요. */
  agent?: ReturnType<AgentService['chosen']>;
  state: 'building' | 'checking';
  /** 검사까지 마친 것을 합치고 있는지예요. 합치다 다시 만들거나 검사해도 그대로예요. */
  merging: boolean;
  doing?: Doing;
  abort: AbortController;
}

/** 확정한 PRD를 앱으로 만들어요. 시뮬레이터를 함께 써서 프로젝트마다 한 번에 하나만 만들어요. */
@Injectable()
export class RequestBuildService implements OnApplicationBootstrap, OnModuleDestroy {
  /** 방금 `main`에 합친 요청의 id예요. */
  readonly landed = new Subject<string>();
  private running?: Running;
  private readonly logger = new Logger(RequestBuildService.name);

  constructor(
    private readonly requestBuildRepository: RequestBuildRepository,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestPrdRepository: RequestPrdRepository,
    private readonly taskService: TaskService,
    private readonly teamService: TeamService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly codeStructureService: CodeStructureService,
    private readonly appWorkspace: AppWorkspace,
    private readonly agentService: AgentService,
    private readonly mac: Mac,
    private readonly place: Place,
    private readonly featureSwitchService: FeatureSwitchService,
  ) {
    taskService.settled.subscribe((requestId) => this.settle(requestId));
    taskService.resumed.subscribe(({ requestId, kind, note }) => {
      if (note) this.sendBack(requestId, kind, note);
      else if (kind === 'hosting' && this.requestBuildRepository.latest(requestId)!.held) {
        // 구성을 확정했어도 화면은 아직 아무도 보지 않아서, 만든 것을 그대로 두고 보고 합치게 해요.
        this.askToResume(requestId);
        return;
      }
      this.enqueue(requestId, kind !== 'build' && !note);
    });
  }

  /**
   * 서버가 꺼지기 전에 만들던 것과 차례를 기다리던 것을 이어서 만들고, 쉬고 있는 것은 결정할 일에 올려요.
   *
   * 데이터가 깨진 프로젝트도 보관할 수 있게, 읽지 못해도 던지지 않아요.
   */
  onApplicationBootstrap(): void {
    try {
      this.proceed();
      for (const { id } of this.featureRequestService.list()) this.askToResume(id);
    } catch (error) {
      this.logger.error(`만들던 것을 이어 가지 못했어요: ${this.place.id}`, (error as Error).stack);
    }
  }

  find(requestId: string): RequestBuildResponse {
    const { participants } = this.featureRequestService.find(requestId);
    const team = this.teamService.find();
    return {
      ...this.now(requestId),
      locked: heldBy(participants, team).includes(team.me) ? undefined : '참여자만 만들고 합칠 수 있어요.',
      kept: this.kept(requestId),
    };
  }

  private unlocked(requestId: string): RequestBuildResponse {
    const build = this.find(requestId);
    if (build.locked) throw new ForbiddenException(build.locked);
    return build;
  }

  private now(requestId: string): RequestBuildResponse {
    const away = this.mac.away(this.place.id);
    const waitingForMac: Doing | undefined = away ? { kind: 'stage', text: away } : undefined;
    if (this.running?.requestId === requestId) {
      const { state, merging, doing, startedAt, abort } = this.running;
      if (abort.signal.aborted)
        return { state: 'canceling', cancelingMerge: merging, doing: CANCELING, cancelable: false };
      return {
        state: merging ? 'merging' : state,
        doing: waitingForMac ?? doing,
        startedAt,
        cancelable: true,
      };
    }
    const waiting = this.waiting(requestId);
    if (waiting)
      return {
        state: waiting.merges ? 'merging' : 'queued',
        doing: waitingForMac ?? WAITING,
        cancelable: true,
      };
    return { ...this.rest(requestId), cancelable: false };
  }

  steps(requestId: string): BuildStep[] {
    this.featureRequestService.find(requestId);
    return this.requestBuildRepository.steps(requestId);
  }

  /** 마지막으로 검사를 통과한 것에서 바뀐 파일이에요. `main`에 합친 뒤에도 그대로 볼 수 있어요. */
  changes(requestId: string): BuildChanges {
    this.featureRequestService.find(requestId);
    const files = this.requestBuildRepository.changes(requestId);
    return {
      count: files.length,
      added: files.reduce((total, file) => total + file.added, 0),
      removed: files.reduce((total, file) => total + file.removed, 0),
      files,
    };
  }

  /** 화면으로 확인할 규칙이 보이는 이미지예요. */
  shot(requestId: string, rule: string): Uint8Array {
    this.featureRequestService.find(requestId);
    const image = this.requestBuildRepository.shot(requestId, rule);
    if (!image)
      throw new NotFoundException('이 규칙이 보이는 화면을 찍은 이미지가 없어요. 브랜치를 띄워서 봐요.');
    return image;
  }

  /** 확정한 PRD를 만들기 시작하거나, 멈춘 것을 이어서 만들어요. */
  start(requestId: string): RequestBuildResponse {
    const { state } = this.unlocked(requestId);
    if (state === 'none') throw new ConflictException('참여자가 PRD를 모두 확정해야 만들 수 있어요.');
    if (state !== 'ready' && state !== 'stopped')
      throw new ConflictException('이미 만들었거나 만들고 있어요.');
    return this.resume(requestId);
  }

  /** 화면으로 확인할 규칙까지 사람이 본 것을 `main`에 합쳐요. */
  merge(requestId: string, form: unknown): RequestBuildResponse {
    const { state, head } = this.unlocked(requestId);
    if (state !== 'built') throw new ConflictException('만든 것만 합칠 수 있어요.');
    if ((form as Partial<MergeForm> | undefined)?.head !== head)
      throw new ConflictException('보는 사이에 다시 만들었어요. 새로 만든 것을 보고 합쳐요.');
    return this.resume(requestId);
  }

  /** 어느 화면에서 눌러도 결정할 일에 누가 정했는지 남게, 올라온 결정을 받아들여요. */
  private resume(requestId: string): RequestBuildResponse {
    this.taskService.decide(this.askToResume(requestId)!.id, { approve: true });
    return this.find(requestId);
  }

  /** 띄운 명령이 모두 꺼질 때까지는 취소하는 중이에요. 만들던 것은 사본에 남아서 이어서 만들 수 있어요. */
  cancel(requestId: string): RequestBuildResponse {
    if (!this.unlocked(requestId).cancelable) throw new ConflictException('지금은 취소할 것이 없어요.');
    const waiting = this.waiting(requestId);
    if (waiting) this.requestBuildRepository.drop(waiting.id);
    if (this.running?.requestId === requestId) {
      this.running.abort.abort(CANCELED);
      // 하던 일이 꺼지기 전에 서버가 꺼져도, 다시 띄웠을 때 취소한 것을 이어서 만들지 않게 먼저 적어요.
      this.requestBuildRepository.finish(this.running.id, stopped(this.running, canceled(this.running)));
    } else {
      this.askToResume(requestId);
    }
    return this.find(requestId);
  }

  /** 만들던 것을 지울 수 없는 까닭이에요. */
  kept(requestId: string): string | undefined {
    if (this.running?.requestId === requestId || this.waiting(requestId))
      return '만들고 있어서 지울 수 없어요. 취소한 뒤에 지워요.';
    return this.requestBuildRepository.merged(requestId)
      ? '이미 main에 합친 기능이라 지울 수 없어요.'
      : undefined;
  }

  /** 이 가운데 `main`에 합치고 쉬는 요청이에요. 다시 확정해서 만들 것이 생겼으면 넣지 않아요. */
  merged(ids: string[]): string[] {
    return ids.filter((id) => this.now(id).state === 'merged');
  }

  /**
   * 만들던 사본이 앞의 Mac에만 있어서, 다른 Mac에 이으면 합치지 않은 것을 모두 다시 만들게 해요.
   *
   * 앞의 Mac을 기다리던 것은 새 Mac에서 저절로 처음부터 만들어요.
   */
  remake(): void {
    this.requestBuildRepository.remake('다른 Mac으로 옮겨서 다시 만들어야 해요.');
    this.running?.abort.abort(MOVED);
    for (const { id } of this.featureRequestService.list()) this.askToResume(id);
  }

  onModuleDestroy(): void {
    this.running?.abort.abort();
  }

  /** 만들지도 기다리지도 않을 때의 상태예요. */
  private rest(requestId: string): Omit<RequestBuildResponse, 'cancelable'> {
    if (this.taskService.prdStage(requestId) !== 'settled') return { state: 'none' };
    const ask = this.asked(requestId);
    if (ask) return { state: 'asking', problem: `결정할 일에서 답을 기다려요: ${ask.question}` };
    const build = this.requestBuildRepository.latest(requestId);
    const { version, prd } = this.requestPrdRepository.latest(requestId)!;
    if (build?.prdVersion !== version) return { state: 'ready' };
    if (build.problem) return { state: 'stopped', problem: build.problem };
    if (build.merged) return { state: 'merged', pull: build.pull };
    if (this.isUnconfirmed(requestId, build.hosting))
      return { state: 'asking', problem: '결정할 일에서 서버 구성을 확정하기를 기다려요.' };
    return {
      state: 'built',
      held: build.held,
      branch: branchOf(requestId),
      pull: build.pull,
      head: build.range?.head,
      toSee: screenRules(prd),
    };
  }

  /** 만들다 막혀서 묻고 아직 답을 받지 못한 것이에요. */
  private asked(requestId: string): PrdAsk | undefined {
    const { prd } = this.requestPrdRepository.latest(requestId)!;
    return prd.asks.find(({ fromBuild, answer }) => fromBuild && !answer);
  }

  /** 앱의 서버 구성이 `main`의 것과 다른데 맡은 역할이 아직 확정하지 않았는지예요. */
  private isUnconfirmed(requestId: string, plan: ServerPlan | undefined): boolean {
    if (!plan) return false;
    const before = this.requestBuildRepository.hosting();
    return !(before && isSamePlan(before, plan)) && !this.taskService.isConfirmed(requestId, plan);
  }

  /** 사람이 정해야 이어 가는 채로 쉬고 있으면 결정할 일에 올려요. */
  private askToResume(requestId: string): Task | undefined {
    const { state, problem, held } = this.now(requestId);
    if (state === 'asking' && !this.asked(requestId)) {
      const { hosting: plan } = this.requestBuildRepository.latest(requestId)!;
      const hosting = { plan: plan!, before: this.requestBuildRepository.hosting() };
      return this.taskService.askToResume(requestId, { kind: 'hosting', hosting });
    }
    const kind = BUILD_DECISIONS[state];
    const reason = problem ?? held ?? '확정했지만 아직 만들지 않았어요.';
    return kind && this.taskService.askToResume(requestId, { kind, reason });
  }

  private waiting(requestId: string): Pick<Build, 'id' | 'merges'> | undefined {
    return this.requestBuildRepository.waiting().find((build) => build.requestId === requestId);
  }

  /** 사람이 적은 고칠 것을 다음 에이전트가 이어받게 적어 둬요. 시작하기 전에 취소해도 남아요. */
  private sendBack(requestId: string, kind: BuildTaskKind, note: string): void {
    const { version } = this.requestPrdRepository.latest(requestId)!;
    const last = this.requestBuildRepository.latest(requestId);
    const isHosting = kind === 'hosting';
    const wanted = isHosting ? last?.wanted : joined(kind === 'build' ? last?.wanted : undefined, note);
    // 고친 구성은 맡은 역할이 다시 확정해서, 참여자가 따로 보고 합치지 않게 `wanted`에 넣지 않아요.
    const unfixed = isHosting
      ? joined(`서버 구성(\`${SERVER_PLAN_FILE}\`)을 돌려보내면서 적었어요.\n${note}`, last?.unfixed)
      : last?.unfixed;
    const problem = '고칠 것을 적어 돌려보냈어요. 이어서 만들면 그것부터 고쳐요.';
    this.requestBuildRepository.sendBack(requestId, version, { problem, unfixed, wanted });
  }

  /** 운영자가 꺼 뒀으면 다시 켜진 뒤에 사람이 시작해요. 기다리던 것을 남겨 두면 차례가 왔을 때 새 PRD를 만들거나 앞의 PRD로 만든 것을 합쳐서, 함께 거둬요. */
  private settle(requestId: string): void {
    if (!this.featureSwitchService.blocked('build', this.place.organization)) {
      this.enqueue(requestId, false);
      return;
    }
    const waiting = this.waiting(requestId);
    if (waiting) this.requestBuildRepository.drop(waiting.id);
    this.askToResume(requestId);
  }

  private enqueue(requestId: string, merges: boolean): void {
    this.requestBuildRepository.wait(requestId, this.requestPrdRepository.latest(requestId)!.version, merges);
    if (!this.running) this.proceed();
  }

  /** 만들다 만 것이 있으면 그것부터, 없으면 차례를 기다리던 것을 만들기 시작해요. */
  private proceed(): void {
    const build = this.requestBuildRepository.unfinished() ?? this.next();
    if (!build) return;
    acting.exit(() => {
      this.running = {
        ...build,
        state: 'building',
        merging: build.range !== undefined,
        abort: new AbortController(),
      };
      void this.work(this.running);
    });
  }

  /** 차례를 기다리던 것 가운데 만들 수 있는 첫 번째를 시작한 것으로 적어요. */
  private next(): Build | undefined {
    for (const { id, requestId, merges } of this.requestBuildRepository.waiting()) {
      // 기다리는 사이에 다시 이야기해서 바뀐 PRD는 확정하면, 막혀서 물은 것은 답하면 다시 들어와요.
      if (this.taskService.prdStage(requestId) !== 'settled' || this.asked(requestId)) {
        this.requestBuildRepository.drop(id);
        continue;
      }
      const last = this.requestBuildRepository.latest(requestId);
      this.requestBuildRepository.start(id, this.requestPrdRepository.latest(requestId)!.version, {
        range: merges ? last?.range : undefined,
        // 고친 것을 아직 보지 않았으면, 그사이 PRD를 다시 확정했어도 보고 합치게 이어받아요.
        wanted: merges ? undefined : last?.wanted,
        unfixed: last?.unfixed,
      });
      return this.requestBuildRepository.unfinished();
    }
    return undefined;
  }

  private async work(running: Running): Promise<void> {
    const { id, requestId, abort } = running;
    const { prd } = this.requestPrdRepository.latest(requestId)!;
    try {
      this.assertSettled(running);
      if (!running.range || running.unfixed) await this.build(running, prd, false);
      const { held, head, hosting } = await this.land(running, prd);
      const merged = head !== undefined;
      const serverOnly = merged && isServerOnly(this.requestBuildRepository.changes(requestId));
      this.requestBuildRepository.finish(id, { held, merged, head, hosting, serverOnly });
      if (merged) this.landed.next(requestId);
    } catch (error) {
      const isMoved = abort.signal.reason === MOVED;
      if (isMoved || error instanceof LostCall) {
        this.note(running, 'stage', isMoved ? MOVED.message : 'Mac에서 하던 일이 끊겨서 이어 해요.');
        this.running = undefined;
        this.proceed();
        return;
      }
      if (isShutDown(abort.signal)) return;
      const why = abort.signal.aborted ? canceled(running) : (error as Error).message;
      this.note(running, 'failed', why);
      this.requestBuildRepository.finish(id, stopped(running, why));
    }
    this.running = undefined;
    this.askToResume(requestId);
    this.proceed();
  }

  /**
   * 검사를 통과할 때까지 만들어요. 검사에 걸리면 까닭을 에이전트에게 돌려줘서 고치게 하고, 그래도 안 되면 던져요.
   *
   * `made`면 이미 검사를 통과한 것이라 검사부터 하고, 걸릴 때만 에이전트에게 시켜요. `main`과 부딪혔으면 `made`라도
   * 에이전트가 풀어요.
   */
  private async build(running: Running, prd: Prd, made: boolean): Promise<void> {
    const { requestId, abort } = running;
    const agent = (running.agent ??= this.agentService.chosen());
    const { label, createdAt } = this.featureRequestService.find(requestId);
    this.note(running, 'stage', '앱 저장소의 사본을 준비해요.');
    const clashed = await this.appWorkspace.open(
      {
        request: requestId,
        createdAt,
        removedAt: this.featureRequestService.removedAt(requestId),
        prd,
        agent: agent.id,
        checked: made ? running.range!.head : undefined,
      },
      abort.signal,
    );
    // Mac이 켜지기를 기다리는 사이에 PRD를 다시 정했을 수도 있어요.
    this.assertSettled(running);
    const clash = refused('`main`과 합치다 부딪힌 파일이에요. 두 쪽의 뜻을 모두 살려서 풀어요.', clashed);
    if (clash) this.leave(running, joined(clash, running.unfixed));
    if (made && !running.unfixed) {
      this.leave(running, await this.check(running));
      if (!running.unfixed) return this.passed(running, prd);
    }
    let problem = reworked(running);
    if (problem) this.note(running, 'failed', problem);
    let session: string | undefined;
    for (let left = MAX_REWORKS; ; left--) {
      running.state = 'building';
      const rework = problem ? { session, problem } : undefined;
      this.note(running, 'stage', rework ? '걸린 것을 고치게 해요.' : 'PRD를 보고 만들게 해요.');
      const answer = await agent.build.build(
        {
          request: requestId,
          prd,
          policies: this.teamService.team().policies,
          serverPlan: SERVER_PLAN_GUIDE,
          rework,
        },
        SCHEMA,
        (step) => this.keep(running, step),
        abort.signal,
      );
      session = answer.session;
      const restored = await this.appWorkspace.restore(requestId, abort.signal);
      await this.appWorkspace.commit(requestId, `${label} 만듦`, abort.signal);
      this.assertSettled(running);
      const said = tidied(answer.outcome) as BuildOutcome;
      const errors = shapeErrors(said, BUILD_SPECS, 'outcome', '$');
      if (!errors.length && said.ask) {
        this.taskService.askFromBuild(requestId, said.ask);
        throw new Error(`막혀서 결정할 일에 물었어요: ${said.ask.question}`);
      }
      // 고친 것을 되돌렸으면 나머지도 거기에 기대고 있을 수 있어서, 검사하지 않고 다시 고치게 해요.
      const refusal =
        refused('고칠 수 없는 파일이라 되돌렸어요. 이 파일은 그대로 두고 만들어요.', restored) ||
        refused('답이 규격에 맞지 않아요.', errors);
      problem =
        refusal ||
        (await this.check(running, async ({ definition, structure, hosting }) => [
          ...uncovered(prd, definition as ProductDefinition, structure),
          ...unsent(prd, said.counted, structure),
          ...(await this.unseen(running, prd)),
          ...(await this.unplanned(running, hosting)),
        ]));
      this.leave(running, problem);
      if (!problem) return this.passed(running, prd);
      if (!left) throw new Error(problem);
      this.note(running, 'failed', problem);
    }
  }

  /** 만드는 사이에 PRD가 바뀌었으면 옛 PRD로 묻거나 합치지 않게 던져요. */
  private assertSettled({ requestId, prdVersion }: Running): void {
    const { version } = this.requestPrdRepository.latest(requestId)!;
    if (version !== prdVersion || this.taskService.prdStage(requestId) !== 'settled')
      throw new Error('만드는 사이에 PRD가 바뀌어서 멈췄어요. 확정하면 바뀐 PRD로 이어서 만들어요.');
  }

  /** 앱의 검사를 돌리고 걸린 까닭을 돌려줘요. 통과하면 `more`로 더 볼 것을 봐요. */
  private async check(
    running: Running,
    more: (copy: MappedCopy) => Promise<string[]> = async () => [],
  ): Promise<string> {
    running.state = 'checking';
    this.note(running, 'stage', '앱의 검사를 다시 돌려요.');
    const result = await this.appWorkspace.check(running.requestId, running.abort.signal);
    const problem = 'problem' in result ? result.problem : (await more(result)).join('\n');
    if (!problem) this.note(running, 'stage', '검사를 모두 통과했어요.');
    return problem;
  }

  /** 화면으로 확인할 규칙인데 검사가 이미지를 남기지 않은 것이에요. 사람이 볼 것이 없어요. */
  private async unseen({ requestId, abort }: Running, prd: Prd): Promise<string[]> {
    const rules = screenRules(prd).map(({ id }) => id);
    const unseen = await this.appWorkspace.unseen(requestId, rules, abort.signal);
    return unseen.map((rule) => `규칙(${rule})이 보이는 화면의 이미지가 없어요.`);
  }

  /** 앱의 서버를 고쳤는데 그것을 띄울 구성을 적지 않았거나 틀리게 적은 것이에요. */
  private async unplanned({ requestId, abort }: Running, hosting: MappedCopy['hosting']): Promise<string[]> {
    if (hosting === undefined) return [];
    const { files } = await this.appWorkspace.made(requestId, abort.signal);
    if (!files.some(isServer)) return [];
    return readServerPlan(hosting).errors.map((error) => `서버 구성(\`${SERVER_PLAN_FILE}\`): ${error}`);
  }

  /** 검사를 통과한 것을 적어 둬요. */
  private async passed(running: Running, prd: Prd): Promise<void> {
    const { requestId, abort } = running;
    const rules = screenRules(prd).map(({ id }) => id);
    const made = await this.appWorkspace.made(requestId, abort.signal);
    const shots: Made['shots'] = {};
    // 받는 사이에 취소하거나 서버가 꺼져도 앞서 만든 것이 반만 바뀌지 않게, 모두 받은 뒤에 적어요.
    for (const rule of rules) {
      const image = await this.appWorkspace.shot(requestId, rule, abort.signal);
      if (image !== null) shots[rule] = Buffer.from(image, 'base64');
    }
    this.requestBuildRepository.pass(running, { ...made, shots });
    running.range = made.range;
  }

  /** 확인을 모두 마친 것을 `main`에 합치고 맵에 반영해요. 사람이 봐야 하면 합치지 않고 까닭을 `held`로 돌려줘요. 서버 구성을 확정해야 하면 그것부터 물어요. */
  private async land(
    running: Running,
    prd: Prd,
  ): Promise<Pick<Build, 'held' | 'hosting'> & { head?: string }> {
    const { requestId, abort } = running;
    const unseen = running.wanted
      ? '돌려보내면서 적은 것을 고쳤어요.'
      : screenRules(prd).length && '화면으로 확인할 규칙이 남아 있어요.';
    const held = !running.merges && unseen ? `${unseen} 만든 것을 보고 합쳐요.` : undefined;
    let plan: ServerPlan | undefined;
    running.merging = true;
    for (;;) {
      const { head: checked } = running.range!;
      const { definition, structure, hosting } = await this.appWorkspace.map(
        requestId,
        checked,
        abort.signal,
      );
      this.assertSettled(running);
      if (hosting && this.requestBuildRepository.changes(requestId).some(isServer))
        ({ plan } = readServerPlan(hosting));
      const { label } = this.featureRequestService.find(requestId);
      const pull = await this.appWorkspace.propose(requestId, checked, pullText(label, prd), abort.signal);
      if (pull) this.requestBuildRepository.propose(running.id, pull);
      if (held || this.isUnconfirmed(requestId, plan)) return { held, hosting: plan };
      this.note(running, 'stage', '`main`에 합쳐요.');
      const head = await this.appWorkspace.merge(requestId, checked, abort.signal);
      if (head) {
        this.productDefinitionService.receive(definition);
        this.codeStructureService.receive(structure);
        this.note(running, 'stage', '`main`에 합치고 기능 맵에 반영했어요.');
        return { head, hosting: plan };
      }
      this.note(running, 'stage', '그사이 바뀐 `main`과 합쳐서 다시 검사해요.');
      await this.build(running, prd, true);
    }
  }

  /** 서버가 꺼져도 다음 에이전트가 이어받게 적어 둬요. */
  private leave(running: Running, unfixed: string): void {
    this.requestBuildRepository.leave(running.id, unfixed);
    running.unfixed = unfixed;
  }

  private note(running: Running, kind: 'stage' | 'failed', text: string): void {
    this.keep(running, { kind, text });
  }

  private keep(running: Running, step: Omit<BuildStep, 'at'>): void {
    this.requestBuildRepository.addStep(running.id, step);
    running.doing = { kind: step.kind, text: step.text };
  }
}

const isServer = ({ path }: FileChange): boolean => path.startsWith('Server/');

/** 앱의 화면과 상관없는 제품 정의와 문서는 함께 바뀌어도 돼요. */
const isServerOnly = (files: FileChange[]): boolean =>
  files.some(isServer) &&
  files.every(({ path, was = path }) => [path, was].every((name) => /^(Server|product)\/|\.md$/.test(name)));

const joined = (...texts: (string | undefined)[]): string => texts.filter(Boolean).join('\n\n');

const reworked = ({ unfixed, wanted }: Running): string =>
  joined(wanted && `사람이 고쳐 달라고 적었어요.\n${wanted}`, unfixed);

const canceled = ({ merging }: Running): string =>
  merging ? '합치기를 취소했어요.' : '구현을 취소했어요. 이어서 만들면 하던 데서 이어 가요.';

/** 합치다 멈췄으면 만든 것은 그대로 있어서 다시 합칠 수 있어요. */
const stopped = ({ merging }: Running, why: string): Pick<Build, 'problem' | 'held' | 'merged'> =>
  merging ? { held: why, merged: false } : { problem: why, merged: false };

const isShutDown = ({ aborted, reason }: AbortSignal): boolean => aborted && reason !== CANCELED;

const refused = (why: string, wrong: string[]): string => (wrong.length ? [why, ...wrong].join('\n') : '');

/** 에이전트의 말만 믿지 않고, 맵에 PRD의 규칙이 그대로 있고 테스트로 확인할 규칙마다 방금 통과한 테스트가 있는지 봐요. */
const uncovered = ({ rules }: Prd, definition: ProductDefinition, { results }: CodeStructure): string[] =>
  rules.flatMap(({ id, text, check }) => {
    const rule = definition.rules?.find((found) => found.id === id);
    if (!rule) return [`맵에 규칙(${id})이 없어요: ${text}`];
    if (rule.text !== text) return [`맵에 적은 규칙(${id})의 문장이 PRD와 달라요: ${text}`];
    if (check !== 'test') return [];
    if (!rule.tests?.length) return [`맵의 규칙(${id})에 확인하는 테스트가 없어요: ${text}`];
    return rule.tests
      .filter((test) => results?.outcomes[test] !== 'passed')
      .map((test) => `규칙(${id})의 테스트가 통과한 기록이 없어요: ${test}`);
  });

/** 셀 행동마다 앱 코드가 정말 부르는 이벤트가 있는지 봐요. */
function unsent({ events }: Prd, counted: BuildOutcome['counted'], structure: CodeStructure): string[] {
  return events.flatMap((event) => {
    const keys = counted.filter((count) => count.event === event).map(({ key }) => key);
    if (!keys.length) return [`셀 행동을 남기는 이벤트가 없어요: ${event}`];
    return keys
      .filter((key) => !structure.events?.some((signal) => signal.key === key && signal.uses.length))
      .map((key) => `이벤트(${key})를 남기는 코드가 없어요: ${event}`);
  });
}

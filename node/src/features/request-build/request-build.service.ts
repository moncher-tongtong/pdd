import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { WatchedMap } from '../../utils/watched-map.util.js';
import { jsonSchema, shapeErrors } from '../../utils/shape.util.js';
import { AgentService } from '../agent/agent.service.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import type { CodeStructure } from '../code-structure/entities/code-structure.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { Prd, PrdAsk } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdRepository } from '../request-prd/interfaces/request-prd-repository.interface.js';
import { heldBy, TeamService } from '../team/team.service.js';
import { TaskService } from '../task/task.service.js';
import { BUILD_SPECS, LOCKED_PATHS, MAX_REWORKS } from './constants/request-build.constant.js';
import type { Build, BuildOutcome, BuildStep, ChangeRange } from './entities/request-build.entity.js';
import { AppWorkspace } from './interfaces/app-workspace.interface.js';
import type { BuildAgent, BuildTurn } from './interfaces/build-agent.interface.js';
import { RequestBuildRepository } from './interfaces/request-build-repository.interface.js';
import type { BuildChanges, RequestBuildResponse } from './interfaces/request-build-response.interface.js';

const SCHEMA = jsonSchema(BUILD_SPECS, 'outcome');

/** 사람이 취소해서 멈춘 것이에요. 서버가 꺼져서 멈춘 것과 갈라요. */
const CANCELED = new Error('사람이 취소했어요.');

const now = (): number => Date.now() / 1000;

type Doing = Pick<BuildStep, 'kind' | 'text'>;

const WAITING: Doing = { kind: 'stage', text: '앞의 요청을 마치기를 기다려요.' };
const CANCELING: Doing = { kind: 'stage', text: '하던 일을 취소하고 있어요.' };

interface Running {
  id: number;
  requestId: string;
  /** 만드는 사이에 다시 고르더라도 시작한 에이전트가 마쳐요. */
  agent: BuildAgent;
  prdVersion: number;
  startedAt: number;
  state: 'building' | 'checking';
  /** 검사까지 마친 것을 합치고 있는지예요. 합치다 다시 만들거나 검사해도 그대로예요. */
  merging: boolean;
  doing?: Doing;
  abort: AbortController;
}

/** 확정한 PRD를 앱으로 만들어요. 시뮬레이터를 함께 써서 프로젝트마다 한 번에 하나만 만들어요. */
@Injectable()
export class RequestBuildService implements OnModuleDestroy {
  /** 차례를 기다리거나 취소하면 알려요. 만들면서 한 일은 저장소에 적으면서 알려요. */
  readonly progress = new Subject<void>();

  /** 값은 사람이 만든 것을 보고 합치라고 했는지예요. */
  private readonly queue = new WatchedMap<string, boolean>(() => this.progress.next());
  private running?: Running;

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
  ) {
    taskService.settled.subscribe((requestId) => this.enqueue(requestId, false));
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
    if (this.running?.requestId === requestId) {
      const { state, merging, doing, startedAt, abort } = this.running;
      if (abort.signal.aborted)
        return { state: 'canceling', cancelingMerge: merging, doing: CANCELING, cancelable: false };
      return { state: merging ? 'merging' : state, doing, startedAt, cancelable: true };
    }
    const looked = this.queue.get(requestId);
    if (looked !== undefined)
      return { state: looked ? 'merging' : 'queued', doing: WAITING, cancelable: true };
    return { ...this.rest(requestId), cancelable: false };
  }

  steps(requestId: string): BuildStep[] {
    this.featureRequestService.find(requestId);
    return this.requestBuildRepository.steps(requestId);
  }

  /** 마지막으로 만들면서 바뀐 파일이에요. `main`에 합친 뒤에도 그대로 볼 수 있어요. */
  async changes(requestId: string): Promise<BuildChanges> {
    this.featureRequestService.find(requestId);
    const range = this.requestBuildRepository.latest(requestId)?.range;
    const files = range ? await this.appWorkspace.changes(range) : [];
    return {
      count: files.length,
      added: files.reduce((total, file) => total + file.added, 0),
      removed: files.reduce((total, file) => total + file.removed, 0),
      files,
    };
  }

  /** 확정한 PRD를 만들기 시작하거나, 멈춘 것을 이어서 만들어요. */
  start(requestId: string): RequestBuildResponse {
    const { state } = this.unlocked(requestId);
    if (state === 'none') throw new ConflictException('참여자가 PRD를 모두 확정해야 만들 수 있어요.');
    if (state !== 'ready' && state !== 'stopped')
      throw new ConflictException('이미 만들었거나 만들고 있어요.');
    this.enqueue(requestId, false);
    return this.find(requestId);
  }

  /** 화면으로 확인할 규칙까지 사람이 본 것을 `main`에 합쳐요. */
  merge(requestId: string): RequestBuildResponse {
    if (this.unlocked(requestId).state !== 'built') throw new ConflictException('만든 것만 합칠 수 있어요.');
    this.enqueue(requestId, true);
    return this.find(requestId);
  }

  /** 띄운 명령이 모두 꺼질 때까지는 취소하는 중이에요. 만들던 것은 사본에 남아서 이어서 만들 수 있어요. */
  cancel(requestId: string): RequestBuildResponse {
    if (!this.unlocked(requestId).cancelable) throw new ConflictException('지금은 취소할 것이 없어요.');
    if (!this.queue.delete(requestId)) {
      this.running!.abort.abort(CANCELED);
      this.progress.next();
    }
    return this.find(requestId);
  }

  /** 만들던 것을 지울 수 없는 까닭이에요. */
  kept(requestId: string): string | undefined {
    if (this.running?.requestId === requestId || this.queue.has(requestId))
      return '만들고 있어서 지울 수 없어요. 취소한 뒤에 지워요.';
    return this.requestBuildRepository.merged(requestId)
      ? '이미 main에 합친 기능이라 지울 수 없어요.'
      : undefined;
  }

  async discard(requestId: string): Promise<void> {
    const kept = this.kept(requestId);
    if (kept) throw new ConflictException(kept);
    await this.appWorkspace.discard(requestId);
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
    if (!build.finishedAt) return { state: 'stopped', problem: '만드는 동안 서버가 꺼졌어요.' };
    if (build.problem) return { state: 'stopped', problem: build.problem };
    if (build.merged) return { state: 'merged' };
    return {
      state: 'built',
      held: build.held,
      branch: this.appWorkspace.branch(requestId),
      toSee: prd.rules.filter(({ check }) => check === 'screen').map(({ text }) => text),
    };
  }

  /** 만들다 막혀서 묻고 아직 답을 받지 못한 것이에요. */
  private asked(requestId: string): PrdAsk | undefined {
    const { prd } = this.requestPrdRepository.latest(requestId)!;
    return prd.asks.find(({ fromBuild, answer }) => fromBuild && !answer);
  }

  private enqueue(requestId: string, looked: boolean): void {
    this.queue.set(requestId, looked);
    if (!this.running) void this.work();
  }

  private async work(): Promise<void> {
    for (const [requestId, looked] of this.queue) {
      this.queue.delete(requestId);
      // 기다리는 사이에 다시 이야기해서 바뀐 PRD는 확정하면, 막혀서 물은 것은 답하면 다시 들어와요.
      if (this.taskService.prdStage(requestId) !== 'settled' || this.asked(requestId)) continue;
      const { version, prd } = this.requestPrdRepository.latest(requestId)!;
      const made = looked ? this.requestBuildRepository.latest(requestId)?.range : undefined;
      const id = this.requestBuildRepository.start(requestId, version);
      const abort = new AbortController();
      this.running = {
        id,
        requestId,
        agent: this.agentService.chosen().build,
        prdVersion: version,
        startedAt: now(),
        state: 'building',
        merging: looked,
        abort,
      };
      try {
        const range = made ?? (await this.build(this.running, prd, looked));
        this.requestBuildRepository.finish(id, await this.land(this.running, prd, looked, range));
      } catch (error) {
        if (isShutDown(abort.signal)) return;
        const problem = abort.signal.aborted
          ? '구현을 취소했어요. 이어서 만들면 하던 데서 이어 가요.'
          : (error as Error).message;
        this.note(this.running, 'failed', problem);
        this.requestBuildRepository.finish(id, { problem, merged: false });
      }
      this.running = undefined;
    }
  }

  /**
   * 만들어서 바뀐 범위를 돌려줘요. 검사에 걸리면 까닭을 에이전트에게 돌려줘서 고치게 하고, 그래도 안 되면 던져요.
   *
   * `made`면 이미 만든 것이라 검사부터 하고, 걸릴 때만 에이전트에게 시켜요.
   */
  private async build(running: Running, prd: Prd, made: boolean): Promise<ChangeRange> {
    const { requestId, agent, abort } = running;
    const { label } = this.featureRequestService.find(requestId);
    this.note(running, 'stage', '앱 저장소의 사본을 준비해요.');
    const prepare = (copy: string): Promise<void> => agent.prepare(copy, abort.signal);
    const folder = await this.appWorkspace.open(requestId, prd, LOCKED_PATHS, prepare, abort.signal);
    if (made) {
      const problem = await this.check(running);
      if (!problem) return this.appWorkspace.range(requestId, abort.signal);
      this.note(running, 'failed', problem);
    }
    let rework: BuildTurn['rework'];
    for (let left = MAX_REWORKS; ; left--) {
      running.state = 'building';
      this.note(running, 'stage', rework ? '걸린 것을 고치게 해요.' : 'PRD를 보고 만들게 해요.');
      const { outcome, session } = await agent.build(
        { folder, requestId, policies: this.teamService.find().policies, locked: LOCKED_PATHS, rework },
        SCHEMA,
        (step) => this.keep(running, step),
        abort.signal,
      );
      const restored = await this.appWorkspace.restore(requestId, LOCKED_PATHS, abort.signal);
      await this.appWorkspace.commit(requestId, `${label} 만듦`, abort.signal);
      this.assertSettled(running);
      const { covered, counted, ask } = checked(outcome);
      if (ask) {
        this.taskService.askFromBuild(requestId, ask);
        throw new Error(`막혀서 결정할 일에 물었어요: ${ask.question}`);
      }
      // 고친 것을 되돌렸으면 나머지도 거기에 기대고 있을 수 있어서, 검사하지 않고 다시 고치게 해요.
      const problem = restored.length
        ? `고칠 수 없는 파일이라 되돌렸어요. 이 파일은 그대로 두고 만들어요.\n${restored.join('\n')}`
        : await this.check(running, (structure) =>
            [...uncovered(prd, covered, structure), ...unsent(prd, counted, structure)].join('\n'),
          );
      if (!problem) return this.appWorkspace.range(requestId, abort.signal);
      if (!left) throw new Error(problem);
      this.note(running, 'failed', problem);
      rework = { session, problem };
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
    more: (structure: CodeStructure) => string = () => '',
  ): Promise<string> {
    running.state = 'checking';
    this.note(running, 'stage', '서버가 앱의 검사를 다시 돌려요.');
    const result = await this.appWorkspace.check(running.requestId, running.abort.signal);
    const problem = 'problem' in result ? result.problem : more(result);
    if (!problem) this.note(running, 'stage', '검사를 모두 통과했어요.');
    return problem;
  }

  /** 확인을 모두 마친 것을 `main`에 합치고 맵에 반영해요. 합치지 않았으면 까닭을 `held`로 돌려줘요. */
  private async land(
    running: Running,
    prd: Prd,
    looked: boolean,
    made: ChangeRange,
  ): Promise<Pick<Build, 'held' | 'merged' | 'range'>> {
    const { requestId, abort } = running;
    if (!looked && prd.rules.some(({ check }) => check === 'screen'))
      return {
        held: '화면으로 확인할 규칙이 남아 있어요. 만든 것을 보고 합쳐요.',
        merged: false,
        range: made,
      };
    running.merging = true;
    let range = made;
    try {
      for (;;) {
        this.note(running, 'stage', '`main`에 합쳐요.');
        const { definition, structure } = await this.appWorkspace.map(requestId, abort.signal);
        this.assertSettled(running);
        if (await this.appWorkspace.merge(requestId, range.head, abort.signal)) {
          this.productDefinitionService.receive(definition);
          this.codeStructureService.receive(structure);
          break;
        }
        this.note(running, 'stage', '그사이 바뀐 `main`과 합쳐서 다시 검사해요.');
        range = await this.build(running, prd, true);
      }
    } catch (error) {
      if (isShutDown(abort.signal)) throw error;
      const held = abort.signal.aborted ? '합치기를 취소했어요.' : (error as Error).message;
      this.note(running, 'failed', held);
      return { held, merged: false, range };
    }
    this.note(running, 'stage', '`main`에 합치고 기능 맵에 반영했어요.');
    return { merged: true, range };
  }

  private note(running: Running, kind: 'stage' | 'failed', text: string): void {
    this.keep(running, { kind, text });
  }

  private keep(running: Running, step: Omit<BuildStep, 'at'>): void {
    this.requestBuildRepository.addStep(running.id, step);
    running.doing = { kind: step.kind, text: step.text };
  }
}

const isShutDown = ({ aborted, reason }: AbortSignal): boolean => aborted && reason !== CANCELED;

function checked(outcome: unknown): BuildOutcome {
  const errors = shapeErrors(outcome, BUILD_SPECS, 'outcome', '$');
  if (errors.length) throw new Error(`만든 결과가 규격에 맞지 않아요.\n${errors.join('\n')}`);
  return outcome as BuildOutcome;
}

/** 에이전트의 말만 믿지 않고, 테스트로 확인할 규칙마다 방금 돌려서 통과한 테스트가 있는지 봐요. */
function uncovered({ rules }: Prd, covered: BuildOutcome['covered'], { results }: CodeStructure): string[] {
  return rules
    .filter(({ check }) => check === 'test')
    .flatMap(({ id, text }) => {
      const tests = covered.filter(({ rule }) => rule === id).flatMap((cover) => cover.tests);
      if (!tests.length) return [`규칙(${id})을 확인하는 테스트가 없어요: ${text}`];
      return tests
        .filter((test) => results?.outcomes[test] !== 'passed')
        .map((test) => `규칙(${id})의 테스트가 통과한 기록이 없어요: ${test}`);
    });
}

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

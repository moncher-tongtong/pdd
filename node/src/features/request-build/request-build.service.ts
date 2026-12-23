import { ConflictException, Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { jsonSchema, shapeErrors } from '../../utils/shape.util.js';
import type { CodeStructure } from '../code-structure/entities/code-structure.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { Prd } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdRepository } from '../request-prd/interfaces/request-prd-repository.interface.js';
import { TaskService } from '../task/task.service.js';
import { BUILD_SPECS, MAX_REWORKS } from './constants/request-build.constant.js';
import type { BuildOutcome, BuildStep } from './entities/request-build.entity.js';
import { AppWorkspace } from './interfaces/app-workspace.interface.js';
import { BuildAgent } from './interfaces/build-agent.interface.js';
import type { BuildTurn } from './interfaces/build-agent.interface.js';
import { RequestBuildRepository } from './interfaces/request-build-repository.interface.js';
import type { RequestBuildResponse } from './interfaces/request-build-response.interface.js';

const SCHEMA = jsonSchema(BUILD_SPECS, 'outcome');

interface Running {
  id: number;
  requestId: string;
  state: 'building' | 'checking';
  doing?: string;
  abort: AbortController;
}

/** 확정한 PRD를 앱으로 만들어요. 시뮬레이터를 함께 써서 한 번에 하나만 만들어요. */
@Injectable()
export class RequestBuildService implements OnModuleDestroy {
  private readonly queue: string[] = [];
  private running?: Running;

  constructor(
    private readonly requestBuildRepository: RequestBuildRepository,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestPrdRepository: RequestPrdRepository,
    private readonly taskService: TaskService,
    private readonly appWorkspace: AppWorkspace,
    private readonly buildAgent: BuildAgent,
  ) {
    taskService.settled.subscribe((requestId) => this.enqueue(requestId));
  }

  find(requestId: string): RequestBuildResponse {
    this.featureRequestService.find(requestId);
    if (this.running?.requestId === requestId) {
      const { state, doing } = this.running;
      return { state, doing };
    }
    if (this.queue.includes(requestId)) return { state: 'queued' };
    if (this.taskService.prdStage(requestId) !== 'settled') return { state: 'none' };
    const build = this.requestBuildRepository.latest(requestId);
    if (build?.prdVersion !== this.requestPrdRepository.latest(requestId)!.version) return { state: 'ready' };
    if (!build.finishedAt) return { state: 'stopped', problem: '만드는 동안 서버가 꺼졌어요.' };
    if (build.problem) return { state: 'stopped', problem: build.problem };
    return { state: 'built', branch: this.appWorkspace.branch(requestId) };
  }

  steps(requestId: string): BuildStep[] {
    this.featureRequestService.find(requestId);
    return this.requestBuildRepository.steps(requestId);
  }

  /** 확정한 PRD를 만들기 시작하거나, 멈춘 것을 이어서 만들어요. */
  start(requestId: string): RequestBuildResponse {
    const { state } = this.find(requestId);
    if (state === 'none') throw new ConflictException('참여자가 PRD를 모두 확정해야 만들 수 있어요.');
    if (state !== 'ready' && state !== 'stopped')
      throw new ConflictException('이미 만들었거나 만들고 있어요.');
    this.enqueue(requestId);
    return this.find(requestId);
  }

  onModuleDestroy(): void {
    this.running?.abort.abort();
  }

  private enqueue(requestId: string): void {
    if (this.queue.includes(requestId)) return;
    this.queue.push(requestId);
    if (!this.running) void this.work();
  }

  private async work(): Promise<void> {
    for (let requestId = this.queue.shift(); requestId; requestId = this.queue.shift()) {
      // 기다리는 사이에 다시 이야기해서 바뀐 PRD는 확정하면 다시 들어와요.
      if (this.taskService.prdStage(requestId) !== 'settled') continue;
      const { version, prd } = this.requestPrdRepository.latest(requestId)!;
      const id = this.requestBuildRepository.start(requestId, version);
      this.running = { id, requestId, state: 'building', abort: new AbortController() };
      try {
        await this.build(this.running, prd);
        this.note(id, 'stage', '검사를 모두 통과했어요.');
        this.requestBuildRepository.finish(id);
      } catch (error) {
        if (this.running.abort.signal.aborted) return;
        const { message } = error as Error;
        this.note(id, 'failed', message);
        this.requestBuildRepository.finish(id, message);
      }
      this.running = undefined;
    }
  }

  /** 검사에 걸리면 까닭을 에이전트에게 돌려줘서 고치게 하고, 그래도 안 되면 던져요. */
  private async build(running: Running, prd: Prd): Promise<void> {
    const { id, requestId, abort } = running;
    const { label } = this.featureRequestService.find(requestId);
    this.note(id, 'stage', '앱 저장소의 사본을 준비해요.');
    const folder = await this.appWorkspace.open(requestId, prd, abort.signal);
    let rework: BuildTurn['rework'];
    for (let left = MAX_REWORKS; ; left--) {
      running.state = 'building';
      this.note(id, 'stage', rework ? '걸린 것을 고치게 해요.' : 'PRD를 보고 만들게 해요.');
      const { outcome, session } = await this.buildAgent.build(
        { folder, requestId, rework },
        SCHEMA,
        (step) => {
          this.requestBuildRepository.addStep(id, step);
          if (step.kind === 'say') running.doing = step.text;
        },
        abort.signal,
      );
      await this.appWorkspace.commit(requestId, `${label} 만듦`, abort.signal);
      const { covered, question } = checked(outcome);
      if (question) throw new Error(question);
      running.state = 'checking';
      running.doing = undefined;
      this.note(id, 'stage', '서버가 앱의 검사를 다시 돌려요.');
      const result = await this.appWorkspace.check(requestId, abort.signal);
      const problem = 'problem' in result ? result.problem : uncovered(prd, covered, result);
      if (!problem) return;
      if (!left) throw new Error(problem);
      this.note(id, 'failed', problem);
      rework = { session, problem };
    }
  }

  private note(id: number, kind: 'stage' | 'failed', text: string): void {
    this.requestBuildRepository.addStep(id, { kind, text });
  }
}

function checked(outcome: unknown): BuildOutcome {
  const errors = shapeErrors(outcome, BUILD_SPECS, 'outcome', '$');
  if (errors.length) throw new Error(`만든 결과가 규격에 맞지 않아요.\n${errors.join('\n')}`);
  return outcome as BuildOutcome;
}

/** 에이전트의 말만 믿지 않고, 테스트로 확인할 규칙마다 방금 돌려서 통과한 테스트가 있는지 봐요. */
function uncovered({ rules }: Prd, covered: BuildOutcome['covered'], { results }: CodeStructure): string {
  return rules
    .filter(({ check }) => check === 'test')
    .flatMap(({ id, text }) => {
      const tests = covered.filter(({ rule }) => rule === id).flatMap((cover) => cover.tests);
      if (!tests.length) return [`규칙 ${id}를 확인하는 테스트가 없어요: ${text}`];
      return tests
        .filter((test) => results?.outcomes[test] !== 'passed')
        .map((test) => `규칙 ${id}의 테스트가 통과한 기록이 없어요: ${test}`);
    })
    .join('\n');
}

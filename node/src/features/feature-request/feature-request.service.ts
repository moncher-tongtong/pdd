import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Subject } from 'rxjs';
import { shapeErrors } from '../../utils/shape.util.js';
import { ProductMapService } from '../product-map/product-map.service.js';
import { FEATURE_PROPOSAL_SPECS, MAX_REWORKS } from './constants/feature-request.constant.js';
import type { FeatureProposal, FeatureRequest, Status } from './entities/feature-request.entity.js';
import { mapChanges } from './feature-request-change.js';
import { AppWorkspace } from './interfaces/app-workspace.interface.js';
import { FeatureRequestRepository } from './interfaces/feature-request-repository.interface.js';

type Progress = Partial<FeatureRequest> & { status: Status };

/** 기능 요청을 받아 구현, QA, 배포까지 이어 가요. 시뮬레이터를 함께 쓰니 한 번에 하나만 돌려요. */
@Injectable()
export class FeatureRequestService {
  /** 요청이 하나라도 바뀌면 알려요. */
  readonly changes = new Subject<void>();

  private running?: { id: string; abort: AbortController; settled: Promise<Progress> };

  constructor(
    private readonly featureRequestRepository: FeatureRequestRepository,
    private readonly appWorkspace: AppWorkspace,
    private readonly productMapService: ProductMapService,
  ) {}

  list(): FeatureRequest[] {
    return this.featureRequestRepository.findAll();
  }

  screenshot(id: string, rule: number): Buffer | undefined {
    return this.appWorkspace.screenshot(this.find(id).id, rule);
  }

  /** 양식에서 틀린 곳이에요. 맞으면 빈 목록이에요. */
  errors(value: unknown): string[] {
    const errors = shapeErrors(value, FEATURE_PROPOSAL_SPECS, 'proposal', '$');
    if (errors.length) return errors;
    const { product } = value as FeatureProposal;
    const known = this.productMapService.charted().map?.products.some((found) => found.id === product);
    return known ? [] : [`$.product: 맵에 없는 제품이에요 (${product})`];
  }

  propose(proposal: FeatureProposal): FeatureRequest {
    const request: FeatureRequest = {
      ...proposal,
      id: randomUUID().slice(0, 8),
      createdAt: Date.now() / 1000,
      step: 'implement',
      status: 'queued',
      reworks: 0,
    };
    this.save(request);
    void this.work();
    return request;
  }

  approve(id: string): void {
    this.requeue(id, ['waiting'], { step: 'deploy' });
  }

  /** 멈춘 단계를 다시 해요. */
  retry(id: string): void {
    this.requeue(id, ['failed'], {});
  }

  /** 사람이 적은 말대로 다시 구현해요. */
  revise(id: string, feedback: string): void {
    this.requeue(id, ['waiting', 'failed'], { step: 'implement', feedback });
  }

  /** 하던 일을 멈추고 만들던 것과 요청을 지워요. */
  async discard(id: string): Promise<void> {
    const request = this.find(id);
    if (this.running?.id === id) {
      if (request.step === 'deploy') throw new ConflictException('배포하는 동안에는 지울 수 없어요');
      this.running.abort.abort();
      await this.running.settled;
    }
    await this.appWorkspace.close(request);
    this.featureRequestRepository.remove(id);
    this.changes.next();
  }

  /** 서버를 띄웠을 때 남아 있던 요청을 이어 가요. 돌다가 끊긴 것은 어디까지 했는지 몰라서 사람에게 맡겨요. */
  resume(): void {
    for (const request of this.list().filter(({ status }) => status === 'running')) {
      this.save({ ...request, status: 'failed', reason: '서버가 꺼져서 멈췄어요' });
    }
    void this.work();
  }

  stop(): void {
    this.running?.abort.abort();
  }

  private find(id: string): FeatureRequest {
    const request = this.list().find((found) => found.id === id);
    if (!request) throw new NotFoundException(`없는 요청이에요 (${id})`);
    return request;
  }

  private save(request: FeatureRequest): void {
    this.featureRequestRepository.save(request);
    this.changes.next();
  }

  private requeue(id: string, from: Status[], next: Partial<FeatureRequest>): void {
    const request = this.find(id);
    if (!from.includes(request.status)) throw new ConflictException('지금은 할 수 없는 일이에요');
    this.save({ ...request, ...next, status: 'queued', reason: undefined, reworks: 0 });
    void this.work();
  }

  private async work(): Promise<void> {
    if (this.running) return;
    const next = this.list().find(({ status }) => status === 'queued');
    if (!next) return;
    const request: FeatureRequest = { ...next, status: 'running' };
    this.save(request);
    const abort = new AbortController();
    const settled = this.advance(request, abort.signal).catch((error: Error): Progress => ({
      status: 'failed',
      reason: error.message,
    }));
    this.running = { id: request.id, abort, settled };
    this.save({ ...request, ...(await settled) });
    this.running = undefined;
    await this.work();
  }

  /** 지금 단계를 하고 다음에 어디로 갈지 돌려줘요. */
  private async advance(request: FeatureRequest, signal: AbortSignal): Promise<Progress> {
    switch (request.step) {
      case 'implement': {
        const { question } = await this.appWorkspace.implement(request, signal);
        if (question) return { status: 'failed', reason: question };
        return {
          step: 'check',
          status: 'queued',
          feedback: undefined,
          verdicts: undefined,
          changes: undefined,
        };
      }
      case 'check': {
        const { problem } = await this.appWorkspace.check(request, signal);
        return problem ? this.rework(request, problem) : { step: 'screen', status: 'queued' };
      }
      case 'screen': {
        const { verdicts, problem } = await this.appWorkspace.inspect(request, signal);
        if (problem) return { ...this.rework(request, problem), verdicts };
        const { definition, structure } = await this.appWorkspace.survey(request, signal);
        const changes = this.changesTo(definition, structure);
        return { step: 'approve', status: 'waiting', verdicts, changes };
      }
      case 'approve':
        return { status: 'waiting' };
      case 'deploy': {
        const { behind } = await this.appWorkspace.deploy(request, signal);
        if (behind)
          return this.rework(request, '확인하는 사이에 main이 바뀌었어요. 합친 뒤에도 규칙이 지켜지게 해요.');
        await this.appWorkspace.close(request);
        return { status: 'done' };
      }
    }
  }

  private rework(request: FeatureRequest, problem: string): Progress {
    const back = { step: 'implement', feedback: problem } as const;
    return request.reworks < MAX_REWORKS
      ? { ...back, status: 'queued', reworks: request.reworks + 1 }
      : { ...back, status: 'failed', reason: problem };
  }

  private changesTo(definition: unknown, structure: unknown): FeatureRequest['changes'] {
    const before = this.productMapService.charted().map;
    const { map: after, problems } = this.productMapService.chartOf(definition, structure);
    if (!before || !after) throw new Error(`맵을 견주지 못했어요\n${problems.join('\n')}`);
    return mapChanges(before, after);
  }
}

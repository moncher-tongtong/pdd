import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { IdeaRepository } from '../idea/interfaces/idea-repository.interface.js';
import { TaskService } from '../task/task.service.js';
import { TeamService } from '../team/team.service.js';
import type { RequestDeployResponse } from './interfaces/request-deploy-response.interface.js';

/** 만든 것을 어떻게 배포할지 PRD를 쓰면서 골라요. PRD와 함께 참여자 모두가 확정해요. */
@Injectable()
export class RequestDeployService {
  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly ideaRepository: IdeaRepository,
    private readonly teamService: TeamService,
    private readonly taskService: TaskService,
  ) {}

  find(requestId: string): RequestDeployResponse {
    const { deployNow } = this.featureRequestService.find(requestId);
    return { deployNow, blocked: this.blocked(requestId) };
  }

  choose(requestId: string, form: unknown): RequestDeployResponse {
    const { deployNow } = (form ?? {}) as { deployNow?: unknown };
    if (typeof deployNow !== 'boolean') throw new BadRequestException('즉시 배포할지 정해야 해요.');
    const now = this.find(requestId);
    if (now.blocked) throw new ConflictException(now.blocked);
    if (now.deployNow !== deployNow) {
      this.featureRequestService.chooseDeploy(requestId, deployNow);
      this.taskService.restartPrd(requestId);
    }
    return this.find(requestId);
  }

  private blocked(requestId: string): string | undefined {
    if (this.taskService.prdStage(requestId) === 'settled') return 'PRD를 확정한 뒤에는 바꿀 수 없어요.';
    const { participants } = this.ideaRepository.findAll().find(({ id }) => id === requestId)!;
    return participants.includes(this.teamService.find().me)
      ? undefined
      : '아이디어의 참여자만 바꿀 수 있어요.';
  }
}

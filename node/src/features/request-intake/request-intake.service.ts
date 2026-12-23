import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import type { FeatureRequest } from '../feature-request/entities/feature-request.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { IdeaRepository } from '../idea/interfaces/idea-repository.interface.js';
import { ProductDefinitionService, toldPlace } from '../product-definition/product-definition.service.js';
import { RequestBuildService } from '../request-build/request-build.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { TaskService } from '../task/task.service.js';
import { nameOf, onlyFor, TeamService } from '../team/team.service.js';
import { INTAKE_SPECS } from './constants/request-intake.constant.js';
import type { DirectWork } from './entities/request-intake.entity.js';
import type { DirectWorkResponse } from './interfaces/request-intake-response.interface.js';

@Injectable()
export class RequestIntakeService {
  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly ideaRepository: IdeaRepository,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly requestBuildService: RequestBuildService,
    private readonly requestChatService: RequestChatService,
    private readonly taskService: TaskService,
    private readonly teamService: TeamService,
  ) {}

  /** 바로 시작한 작업을 나중에 시작한 것부터 돌려줘요. */
  list(): DirectWorkResponse[] {
    return this.featureRequestService
      .list()
      .filter(({ direct }) => direct)
      .map((request) => this.told(request));
  }

  /** 에이전트가 먼저 묻게 해요. 시작한 사람은 참여자가 돼요. */
  start(form: unknown): DirectWorkResponse {
    const filled = tidied(form);
    const errors = shapeErrors(filled, INTAKE_SPECS, 'work', '$');
    if (errors.length) throw new BadRequestException(errors);
    const { label, body, figma, place: chosen } = filled as DirectWork;
    const place = chosen && this.productDefinitionService.named(chosen);
    const { me } = this.teamService.find();
    const request = this.featureRequestService.open({
      id: randomUUID().slice(0, 8),
      label,
      idea: place ? `${toldPlace(place)}\n\n${body}` : body,
      figma,
      place,
      direct: true,
      author: me,
      participants: [me],
    });
    this.requestChatService.ask(request.id);
    return this.told(request);
  }

  join(id: string): DirectWorkResponse {
    const { participants } = this.unsettled(id);
    const { me } = this.teamService.find();
    this.featureRequestService.changeParticipants(id, [...new Set([...participants, me])]);
    return this.told(this.featureRequestService.find(id));
  }

  leave(id: string): DirectWorkResponse {
    const { author, participants } = this.unsettled(id);
    const { me } = this.teamService.find();
    if (author === me) throw new ConflictException('시작한 사람은 참여를 그만둘 수 없어요.');
    this.featureRequestService.changeParticipants(
      id,
      participants.filter((member) => member !== me),
    );
    return this.told(this.featureRequestService.find(id));
  }

  /** PRD와 나눈 대화, 만들던 것을 지워요. 아이디어에서 나왔으면 컨펌하기 전으로 돌아가서 다듬고 다시 컨펌할 수 있어요. */
  async remove(id: string): Promise<void> {
    const { author } = this.featureRequestService.find(id);
    const team = this.teamService.find();
    if (author !== team.me) throw new ForbiddenException(onlyFor(author, team, 'PRD를 지울'));
    await this.requestBuildService.discard(id);
    this.requestChatService.forget(id);
    this.featureRequestService.remove(id);
    this.ideaRepository.unconfirm(id);
  }

  private unsettled(id: string): FeatureRequest {
    const request = this.featureRequestService.find(id);
    if (!request.direct)
      throw new ConflictException('아이디어에서 나온 PRD는 컨펌할 때의 참여자가 확정해요.');
    if (this.taskService.prdStage(id) === 'settled')
      throw new ConflictException('PRD를 확정한 뒤에는 참여자를 바꿀 수 없어요.');
    return request;
  }

  private told({ id, label, place, author, participants }: FeatureRequest): DirectWorkResponse {
    const team = this.teamService.find();
    return {
      id,
      label,
      place,
      stage: this.taskService.prdStage(id),
      mine: author === team.me,
      joined: participants.includes(team.me),
      participants: participants.map((member) => nameOf(member, team)),
    };
  }
}

import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { WorkflowIdentity } from './interfaces/workflow-identity.interface.js';

/** 앱 저장소의 CI가 `main`에서 읽어 보낸 것을 그 프로젝트의 맵으로 받아요. */
@Injectable()
export class MapSyncService {
  constructor(
    private readonly workflowIdentity: WorkflowIdentity,
    private readonly directoryService: DirectoryService,
    private readonly runningProjects: RunningProjects,
  ) {}

  /** 이 토큰을 가진 CI가 프로젝트에 맵을 보낼 수 없는 까닭이에요. */
  async refusal(project: string, token: string): Promise<HttpException | undefined> {
    const workflow = await this.workflowIdentity.workflowOf(token);
    if (!workflow) return new UnauthorizedException('GitHub Actions가 이 서버용으로 만든 토큰이 아니에요.');
    // 프로젝트가 있는지는 알 수 없게, 없는 프로젝트와 다른 저장소의 프로젝트에 똑같이 답해요.
    const repository = this.directoryService.repositoryOf(project);
    if (repository?.toLowerCase() !== workflow.repository.toLowerCase())
      return new ForbiddenException(
        `프로젝트에 연결한 저장소가 아니에요. Nod의 프로젝트 설정에서 워크플로를 다시 복사해 주세요: ${workflow.repository}`,
      );
    if (workflow.ref !== 'refs/heads/main')
      return new ForbiddenException(`기능 맵은 main에서만 보낼 수 있어요: ${workflow.ref}`);
    return undefined;
  }

  async receive(project: string, { definition, structure }: Record<string, unknown>): Promise<void> {
    const errors = await this.runningProjects.ask(project, (app) => {
      const wrong = app.get(CodeStructureService).receive(structure);
      if (!wrong.length) app.get(ProductDefinitionService).receive(definition);
      return wrong;
    });
    if (errors.length) throw new BadRequestException(errors);
    this.directoryService.mapSynced(project);
  }
}

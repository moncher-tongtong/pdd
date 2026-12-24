import { Body, Controller, Delete, Get, Param, Post, StreamableFile, UseGuards } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { BuildChangesDto, BuildStepDto, MergeFormDto, RequestBuildDto } from './dto/request-build.dto.js';
import type { BuildStep } from './entities/request-build.entity.js';
import type { BuildChanges, RequestBuildResponse } from './interfaces/request-build-response.interface.js';
import { RequestBuildService } from './request-build.service.js';

@ApiTags('request-build')
@Controller('api/requests/:id/build')
@UseGuards(TeamGuard)
export class RequestBuildController {
  constructor(private readonly requestBuildService: RequestBuildService) {}

  /** GET /api/requests/:id/build 로 확정한 PRD를 어디까지 만들었는지 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getBuild', summary: '확정한 PRD를 어디까지 만들었는지 내놓아요.' })
  @ApiOkResponse({ type: RequestBuildDto })
  getBuild(@Param('id') id: string): RequestBuildResponse {
    return this.requestBuildService.find(id);
  }

  /** GET /api/requests/:id/build/steps 로 만들면서 한 일을 내줘요. */
  @Get('steps')
  @ApiOperation({ operationId: 'getBuildSteps', summary: '만들면서 한 일을 먼저 한 것부터 내놓아요.' })
  @ApiOkResponse({ type: [BuildStepDto] })
  getBuildSteps(@Param('id') id: string): BuildStep[] {
    return this.requestBuildService.steps(id);
  }

  /** GET /api/requests/:id/build/changes 로 만들면서 바뀐 파일을 내줘요. */
  @Get('changes')
  @ApiOperation({ operationId: 'getBuildChanges', summary: '만들면서 바뀐 파일과 줄을 내놓아요.' })
  @ApiOkResponse({ type: BuildChangesDto })
  getBuildChanges(@Param('id') id: string): Promise<BuildChanges> {
    return this.requestBuildService.changes(id);
  }

  /** GET /api/requests/:id/build/shots/:rule 로 화면으로 확인할 규칙의 이미지를 내줘요. */
  @Get('shots/:rule')
  @ApiOperation({ operationId: 'getBuildShot', summary: '화면으로 확인할 규칙이 보이는 이미지를 내놓아요.' })
  @ApiProduces('image/png')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async getBuildShot(@Param('id') id: string, @Param('rule') rule: string): Promise<StreamableFile> {
    return new StreamableFile(await this.requestBuildService.shot(id, rule), { type: 'image/png' });
  }

  /** POST /api/requests/:id/build 로 만들기 시작하거나 멈춘 것을 이어서 만들어요. */
  @Post()
  @ApiOperation({ operationId: 'postBuild', summary: '만들기 시작하거나 멈춘 것을 이어서 만들어요.' })
  @ApiCreatedResponse({ type: RequestBuildDto })
  postBuild(@Param('id') id: string): RequestBuildResponse {
    return this.requestBuildService.start(id);
  }

  /** DELETE /api/requests/:id/build 로 만들거나 합치던 것을 취소해요. */
  @Delete()
  @ApiOperation({ operationId: 'deleteBuild', summary: '만들거나 합치던 것을 취소해요.' })
  @ApiOkResponse({ type: RequestBuildDto })
  deleteBuild(@Param('id') id: string): RequestBuildResponse {
    return this.requestBuildService.cancel(id);
  }

  /** POST /api/requests/:id/build/merge 로 사람이 보고 난 것을 `main`에 합쳐요. */
  @Post('merge')
  @ApiOperation({ operationId: 'postBuildMerge', summary: '만든 것을 사람이 보고 `main`에 합쳐요.' })
  @ApiBody({ type: MergeFormDto })
  @ApiCreatedResponse({ type: RequestBuildDto })
  postBuildMerge(@Param('id') id: string, @Body() body: unknown): RequestBuildResponse {
    return this.requestBuildService.merge(id, body);
  }
}

import { Body, Controller, Delete, HttpCode, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AccountService, actor } from '../account/account.service.js';
import { ProjectDto } from '../directory/dto/directory.dto.js';
import type { ProjectResponse } from '../directory/interfaces/directory-response.interface.js';
import { TeamGuard } from '../team/team.guard.js';
import { NewProjectFormDto, ProjectRunnerFormDto, RunnerFormDto, RunnerPassDto } from './dto/runner.dto.js';
import type { RunnerPassResponse } from './interfaces/runner-response.interface.js';
import { RunnerService } from './runner.service.js';

@ApiTags('runner')
@Controller('api')
@UseGuards(TeamGuard)
export class RunnerController {
  constructor(
    private readonly runnerService: RunnerService,
    private readonly accountService: AccountService,
  ) {}

  @Put('runners/:id')
  @ApiOperation({
    operationId: 'putRunner',
    summary: '이 Mac을 알리고 새 열쇠를 받아요. `id`는 Mac의 앱이 만든 UUID예요.',
  })
  @ApiBody({ type: RunnerFormDto })
  @ApiOkResponse({ type: RunnerPassDto })
  putRunner(@Param('id') id: string, @Body() body: unknown, @Req() request: Request): RunnerPassResponse {
    return this.runnerService.admit(id, body, this.accountService.sessionOf(request)!);
  }

  @Post('projects')
  @ApiOperation({
    operationId: 'postProject',
    summary: '내 Mac에 이은 프로젝트를 만들어요. 초대한 사람만 보고, 만든 사람이 관리해요.',
  })
  @ApiBody({ type: NewProjectFormDto })
  @ApiCreatedResponse({ type: ProjectDto })
  @ApiConflictResponse({ description: '같은 이름의 프로젝트가 이미 있어요.' })
  postProject(@Body() body: unknown): ProjectResponse {
    return this.runnerService.start(body, actor());
  }

  @Put('projects/:id/runner')
  @ApiOperation({
    operationId: 'putProjectRunner',
    summary: '프로젝트의 일을 내 Mac이 하게 해요. 다른 Mac에서 만들고 합치지 않은 것은 다시 만들어야 해요.',
  })
  @ApiBody({ type: ProjectRunnerFormDto })
  @ApiOkResponse({ type: ProjectDto })
  @ApiConflictResponse({ description: '하고 있는 일이 있어요.' })
  putProjectRunner(@Param('id') id: string, @Body() body: unknown): Promise<ProjectResponse> {
    return this.runnerService.link(id, body, actor());
  }

  @Put('projects/:id/runner/mine')
  @ApiOperation({
    operationId: 'putMyRunner',
    summary: '이 프로젝트에서 내가 AI에게 시킨 일을 내 Mac이 하게 해요. 앱의 저장소가 GitHub에 있어야 해요.',
  })
  @ApiBody({ type: ProjectRunnerFormDto })
  @ApiOkResponse({ type: ProjectDto })
  @ApiConflictResponse({ description: '앱의 저장소가 GitHub에 없어요.' })
  putMyRunner(@Param('id') id: string, @Body() body: unknown): ProjectResponse {
    return this.runnerService.join(id, body, actor());
  }

  @Delete('projects/:id/runner/mine')
  @HttpCode(204)
  @ApiOperation({
    operationId: 'deleteMyRunner',
    summary: '이 프로젝트에서 내가 시킨 일을 내 Mac이 그만하게 해요.',
  })
  @ApiNoContentResponse()
  deleteMyRunner(@Param('id') id: string): void {
    this.runnerService.leave(id, actor());
  }

  @Delete('projects/:id/runner')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteProjectRunner', summary: '프로젝트와 Mac의 연결을 끊어요.' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: '하고 있는 일이 있어요.' })
  deleteProjectRunner(@Param('id') id: string): Promise<void> {
    return this.runnerService.unlink(id, actor());
  }
}

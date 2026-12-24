import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { actor } from '../account/account.service.js';
import { TeamGuard } from '../team/team.guard.js';
import { HostGuard } from './directory.guard.js';
import { DirectoryService } from './directory.service.js';
import { DirectoryDto, FolderFormDto, MoveFormDto, ProjectDto, ProjectFormDto } from './dto/directory.dto.js';
import type { DirectoryResponse, ProjectResponse } from './interfaces/directory-response.interface.js';

@ApiTags('directory')
@Controller('api')
export class DirectoryController {
  constructor(private readonly directoryService: DirectoryService) {}

  @Get('directory')
  @UseGuards(TeamGuard)
  @ApiOperation({ operationId: 'getDirectory', summary: '내가 들어간 워크스페이스와 프로젝트를 내놓아요.' })
  @ApiOkResponse({ type: DirectoryDto })
  getDirectory(): DirectoryResponse {
    return this.directoryService.find(actor());
  }

  @Post('projects')
  @UseGuards(HostGuard)
  @ApiBearerAuth()
  @ApiOperation({
    operationId: 'postProject',
    summary: '이 컴퓨터의 앱 저장소를 맡겨요. 이미 맡겼으면 그대로 내놓아요.',
  })
  @ApiBody({ type: FolderFormDto })
  @ApiCreatedResponse({ type: ProjectDto })
  postProject(@Body() body: unknown): ProjectResponse {
    return this.directoryService.add(body);
  }

  @Put('projects/:id')
  @UseGuards(TeamGuard)
  @ApiOperation({ operationId: 'putProject', summary: '프로젝트의 이름과 누가 볼 수 있는지를 바꿔요.' })
  @ApiBody({ type: ProjectFormDto })
  @ApiOkResponse({ type: ProjectDto })
  putProject(@Param('id') id: string, @Body() body: unknown): ProjectResponse {
    return this.directoryService.edit(id, body, actor());
  }

  @Post('projects/:id/move')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'postMove',
    summary: '프로젝트를 다른 워크스페이스로 옮겨요. 옮긴 곳에 없는 사람은 손님이 돼요.',
  })
  @ApiBody({ type: MoveFormDto })
  @ApiCreatedResponse({ type: ProjectDto })
  postMove(@Param('id') id: string, @Body() body: unknown): ProjectResponse {
    return this.directoryService.move(id, body, actor());
  }

  @Post('projects/:id/restore')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'postRestore',
    summary: '보관한 프로젝트를 되살려요. 사람과 규칙, 기다리던 결정이 그대로 돌아와요.',
  })
  @ApiCreatedResponse({ type: ProjectDto })
  postRestore(@Param('id') id: string): ProjectResponse {
    return this.directoryService.restore(id, actor());
  }

  @Post('projects/:id/join')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'postJoin',
    summary: '프로젝트에 들어가요. 워크스페이스의 관리자는 프로젝트의 관리자가 돼요.',
  })
  @ApiCreatedResponse({ type: ProjectDto })
  postJoin(@Param('id') id: string): ProjectResponse {
    return this.directoryService.join(id, actor());
  }
}

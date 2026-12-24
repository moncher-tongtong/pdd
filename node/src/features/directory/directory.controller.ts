import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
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
import { DirectoryDto, FolderFormDto, ProjectDto } from './dto/directory.dto.js';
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
}

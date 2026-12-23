import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { RequestBuildDto } from './dto/request-build.dto.js';
import type { RequestBuildResponse } from './interfaces/request-build-response.interface.js';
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

  /** POST /api/requests/:id/build 로 만들기 시작하거나 멈춘 것을 이어서 만들어요. */
  @Post()
  @ApiOperation({ operationId: 'postBuild', summary: '만들기 시작하거나 멈춘 것을 이어서 만들어요.' })
  @ApiCreatedResponse({ type: RequestBuildDto })
  postBuild(@Param('id') id: string): RequestBuildResponse {
    return this.requestBuildService.start(id);
  }
}

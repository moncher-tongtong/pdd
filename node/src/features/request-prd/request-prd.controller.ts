import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrdEditDto, RequestPrdDto } from './dto/request-prd.dto.js';
import { TeamGuard } from '../team/team.guard.js';
import type { RequestPrdResponse } from './interfaces/request-prd-response.interface.js';
import { RequestPrdService } from './request-prd.service.js';

@ApiTags('request-prd')
@Controller('api/requests/:id/prd')
@UseGuards(TeamGuard)
export class RequestPrdController {
  constructor(private readonly requestPrdService: RequestPrdService) {}

  /** GET /api/requests/:id/prd 로 대화에서 정한 것을 적은 PRD를 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getPrd', summary: '대화에서 정한 것을 적은 PRD를 내놓아요.' })
  @ApiOkResponse({ type: RequestPrdDto })
  getPrd(@Param('id') id: string): RequestPrdResponse {
    return this.requestPrdService.find(id);
  }

  /** POST /api/requests/:id/prd 로 지금까지의 대화를 다시 옮겨 적어요. */
  @Post()
  @ApiOperation({ operationId: 'postPrd', summary: '지금까지의 대화를 PRD로 다시 옮겨 적어요.' })
  @ApiCreatedResponse({ type: RequestPrdDto })
  postPrd(@Param('id') id: string): RequestPrdResponse {
    return this.requestPrdService.rewrite(id);
  }

  /** PUT /api/requests/:id/prd 로 PRD를 대화 없이 바로 고쳐요. */
  @Put()
  @ApiOperation({ operationId: 'putPrd', summary: 'PRD를 대화 없이 바로 고쳐요.' })
  @ApiBody({ type: PrdEditDto })
  @ApiOkResponse({ type: RequestPrdDto })
  putPrd(@Param('id') id: string, @Body() body: unknown): RequestPrdResponse {
    return this.requestPrdService.edit(id, body);
  }
}

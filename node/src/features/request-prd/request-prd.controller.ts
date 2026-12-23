import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequestChatGuard } from '../request-chat/request-chat.guard.js';
import { RequestPrdDto } from './dto/request-prd.dto.js';
import type { RequestPrdResponse } from './interfaces/request-prd-response.interface.js';
import { RequestPrdService } from './request-prd.service.js';

@ApiTags('request-prd')
@Controller('api/requests/:id/prd')
@UseGuards(RequestChatGuard)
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
}

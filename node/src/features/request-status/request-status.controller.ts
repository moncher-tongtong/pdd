import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { RequestStatusDto } from './dto/request-status.dto.js';
import type { RequestStatusResponse } from './interfaces/request-status-response.interface.js';
import { RequestStatusService } from './request-status.service.js';

@ApiTags('request-status')
@Controller('api/requests')
@UseGuards(TeamGuard)
export class RequestStatusController {
  constructor(private readonly requestStatusService: RequestStatusService) {}

  @Get('statuses')
  @ApiOperation({
    operationId: 'getStatuses',
    summary: '요청마다 지금 어디까지 왔고 무엇을 할 수 있는지 내놓아요.',
  })
  @ApiOkResponse({ type: [RequestStatusDto] })
  getStatuses(): RequestStatusResponse[] {
    return this.requestStatusService.list();
  }

  @Get(':id/status')
  @ApiOperation({ operationId: 'getStatus', summary: '요청 하나의 지금 모습을 내놓아요.' })
  @ApiOkResponse({ type: RequestStatusDto })
  getStatus(@Param('id') id: string): RequestStatusResponse {
    return this.requestStatusService.find(id);
  }
}

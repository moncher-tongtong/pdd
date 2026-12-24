import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { StatusGroupDto } from './dto/request-status.dto.js';
import type { StatusGroup } from './interfaces/request-status-response.interface.js';
import { RequestStatusService } from './request-status.service.js';

@ApiTags('request-status')
@Controller('api/requests')
@UseGuards(TeamGuard)
export class RequestStatusController {
  constructor(private readonly requestStatusService: RequestStatusService) {}

  @Get('statuses')
  @ApiOperation({
    operationId: 'getStatuses',
    summary: '요청마다 지금 어디까지 왔고 무엇을 할 수 있는지, 함께 볼 것끼리 묶어 내놓아요.',
  })
  @ApiOkResponse({ type: [StatusGroupDto] })
  getStatuses(): StatusGroup[] {
    return this.requestStatusService.groups();
  }
}

import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { RequestRecordDto } from './dto/request-record.dto.js';
import type { RequestRecordResponse } from './interfaces/request-record-response.interface.js';
import { RequestRecordService } from './request-record.service.js';

@ApiTags('request-record')
@Controller('api/requests/:id/records')
@UseGuards(TeamGuard)
export class RequestRecordController {
  constructor(private readonly requestRecordService: RequestRecordService) {}

  @Get()
  @ApiOperation({
    operationId: 'getRecords',
    summary: '요청 하나를 누가 언제 어떤 역할로 결정했는지 먼저 한 것부터 내놓아요.',
  })
  @ApiOkResponse({ type: [RequestRecordDto] })
  getRecords(@Param('id') id: string): RequestRecordResponse[] {
    return this.requestRecordService.list(id);
  }
}

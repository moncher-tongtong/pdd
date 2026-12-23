import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { MetricsDto } from './dto/event-metric.dto.js';
import { EventMetricService } from './event-metric.service.js';
import type { MetricsResponse } from './interfaces/event-metric-response.interface.js';

@ApiTags('event-metric')
@Controller('api')
@UseGuards(TeamGuard)
export class EventMetricController {
  constructor(private readonly eventMetricService: EventMetricService) {}

  /** GET /api/metrics 로 코드에 있는 이벤트의 지표를 분석 도구에서 읽어 내줘요. */
  @Get('metrics')
  @ApiOperation({ operationId: 'getMetrics', summary: '코드에 있는 이벤트의 지표를 내놓아요.' })
  @ApiOkResponse({ type: MetricsDto })
  getMetrics(): Promise<MetricsResponse> {
    return this.eventMetricService.read();
  }
}

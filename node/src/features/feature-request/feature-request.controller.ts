import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { FeatureRequestDto } from './dto/feature-request.dto.js';
import type { FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestService } from './feature-request.service.js';

@ApiTags('feature-request')
@Controller('api/requests')
@UseGuards(TeamGuard)
export class FeatureRequestController {
  constructor(private readonly featureRequestService: FeatureRequestService) {}

  /** GET /api/requests 로 기능 요청을 나중에 받은 것부터 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getRequests', summary: '기능 요청을 나중에 받은 것부터 내놓아요.' })
  @ApiOkResponse({ type: [FeatureRequestDto] })
  getRequests(): FeatureRequest[] {
    return this.featureRequestService.list();
  }
}

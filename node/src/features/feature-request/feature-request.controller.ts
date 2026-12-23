import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FeatureProposalDto, FeatureRequestDto } from './dto/feature-request.dto.js';
import type { FeatureProposal, FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestService } from './feature-request.service.js';

@ApiTags('feature-request')
@Controller('api/requests')
export class FeatureRequestController {
  constructor(private readonly featureRequestService: FeatureRequestService) {}

  /** GET /api/requests 로 기능 요청을 받은 순서대로 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getRequests', summary: '기능 요청을 받은 순서대로 내놓아요.' })
  @ApiOkResponse({ type: [FeatureRequestDto] })
  getRequests(): FeatureRequest[] {
    return this.featureRequestService.list();
  }

  /** POST /api/requests 로 새 기능을 요청해요. */
  @Post()
  @ApiOperation({ operationId: 'postRequest', summary: '새 기능을 요청해요.' })
  @ApiBody({ type: FeatureProposalDto })
  @ApiCreatedResponse({ type: FeatureRequestDto })
  postRequest(@Body() body: unknown): FeatureRequest {
    const errors = this.featureRequestService.errors(body);
    if (errors.length) throw new BadRequestException(errors);
    return this.featureRequestService.propose(body as FeatureProposal);
  }
}

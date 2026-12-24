import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { PlacePlanDto } from './dto/place-plan.dto.js';
import type { PlacePlan } from './interfaces/place-plan-response.interface.js';
import { PlacePlanService } from './place-plan.service.js';

@ApiTags('place-plan')
@Controller('api/plans')
@UseGuards(TeamGuard)
export class PlacePlanController {
  constructor(private readonly placePlanService: PlacePlanService) {}

  /** GET /api/plans 로 맵의 자리마다 붙은 아이디어와 작업을 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getPlans', summary: '맵의 자리마다 붙은 아이디어와 작업을 내놓아요.' })
  @ApiOkResponse({ type: [PlacePlanDto] })
  getPlans(): PlacePlan[] {
    return this.placePlanService.list();
  }
}

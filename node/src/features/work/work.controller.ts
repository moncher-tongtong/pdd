import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { WorkDto } from './dto/work.dto.js';
import type { Work } from './entities/work.entity.js';
import { WorkService } from './work.service.js';

@ApiTags('work')
@Controller('api/works')
@UseGuards(TeamGuard)
export class WorkController {
  constructor(private readonly workService: WorkService) {}

  /** GET /api/works 로 지금 돌고 있는 일을 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getWorks', summary: '지금 돌고 있는 일을 내놓아요.' })
  @ApiOkResponse({ type: [WorkDto] })
  getWorks(): Work[] {
    return this.workService.list();
  }
}

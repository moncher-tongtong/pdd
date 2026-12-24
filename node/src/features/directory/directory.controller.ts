import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { actor } from '../account/account.service.js';
import { TeamGuard } from '../team/team.guard.js';
import { DirectoryService } from './directory.service.js';
import { DirectoryDto } from './dto/directory.dto.js';
import type { DirectoryResponse } from './interfaces/directory-response.interface.js';

@ApiTags('directory')
@Controller('api/directory')
@UseGuards(TeamGuard)
export class DirectoryController {
  constructor(private readonly directoryService: DirectoryService) {}

  @Get()
  @ApiOperation({ operationId: 'getDirectory', summary: '내가 들어간 프로젝트를 내놓아요.' })
  @ApiOkResponse({ type: DirectoryDto })
  getDirectory(): DirectoryResponse {
    return this.directoryService.find(actor());
  }
}

import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { FlagsDto } from './dto/remote-flag.dto.js';
import type { FlagsResponse } from './interfaces/remote-flag-response.interface.js';
import { RemoteFlagService } from './remote-flag.service.js';

@ApiTags('remote-flag')
@Controller('api')
@UseGuards(TeamGuard)
export class RemoteFlagController {
  constructor(private readonly remoteFlagService: RemoteFlagService) {}

  /** GET /api/flags 로 코드에 있는 플래그를 원격 설정에서 읽어 내줘요. */
  @Get('flags')
  @ApiOperation({ operationId: 'getFlags', summary: '코드에 있는 플래그의 원격 값을 내놓아요.' })
  @ApiOkResponse({ type: FlagsDto })
  getFlags(): Promise<FlagsResponse> {
    return this.remoteFlagService.read();
  }
}

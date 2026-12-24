import { Controller, Get, Sse, UseGuards } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { interval, map, merge } from 'rxjs';
import type { Observable } from 'rxjs';
import { actor } from '../account/account.service.js';
import { HostGuard } from '../directory/directory.guard.js';
import { BEAT_MILLISECONDS } from '../live/constants/live.constant.js';
import { TeamGuard } from '../team/team.guard.js';
import { OverviewChangeDto, WorkCountDto } from './dto/overview.dto.js';
import { OverviewService } from './overview.service.js';

@ApiTags('overview')
@Controller('api')
export class OverviewController {
  constructor(private readonly overviewService: OverviewService) {}

  @Sse('live')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'getLive',
    summary: '내가 들어간 모든 프로젝트에서 무엇이 바뀌었는지 이어서 알려요.',
  })
  @ApiExtraModels(OverviewChangeDto)
  @ApiOkResponse({
    content: { 'text/event-stream': { schema: { $ref: getSchemaPath(OverviewChangeDto) } } },
  })
  streamChanges(): Observable<MessageEvent> {
    return merge(
      this.overviewService.changes(actor()).pipe(map((data) => ({ data }))),
      interval(BEAT_MILLISECONDS).pipe(map(() => ({ type: 'beat', data: '' }))),
    );
  }

  @Get('server/works')
  @UseGuards(HostGuard)
  @ApiBearerAuth()
  @ApiOperation({ operationId: 'getWorkCount', summary: '서버를 끄면 멈출 일의 수를 내놓아요.' })
  @ApiOkResponse({ type: WorkCountDto })
  async getWorkCount(): Promise<WorkCountDto> {
    return { count: await this.overviewService.workCount() };
  }
}

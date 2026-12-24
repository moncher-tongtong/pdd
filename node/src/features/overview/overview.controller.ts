import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseFloatPipe,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { interval, map, merge } from 'rxjs';
import type { Observable } from 'rxjs';
import { actor } from '../account/account.service.js';
import { HostGuard } from '../directory/directory.guard.js';
import { BEAT_MILLISECONDS } from '../live/constants/live.constant.js';
import { TeamGuard } from '../team/team.guard.js';
import {
  OverviewChangeDto,
  OverviewNoticesDto,
  OverviewTasksDto,
  OverviewWorkDto,
  WorkCountDto,
} from './dto/overview.dto.js';
import type {
  OverviewNoticesResponse,
  OverviewTasksResponse,
  OverviewWork,
} from './interfaces/overview-response.interface.js';
import { OverviewService } from './overview.service.js';

/** 없으면 처음 묻는 것이에요. */
const AFTER = new ParseFloatPipe({
  optional: true,
  exceptionFactory: () => new BadRequestException('after에는 앞서 받은 cursor를 적어야 해요.'),
});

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

  @Get('workspaces/:id/tasks')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'getWorkspaceTasks',
    summary: '워크스페이스에서 내가 들어간 프로젝트들의 결정을 내놓아요.',
  })
  @ApiOkResponse({ type: OverviewTasksDto })
  getWorkspaceTasks(@Param('id') id: string): Promise<OverviewTasksResponse> {
    return this.overviewService.tasks(id, actor());
  }

  @Get('workspaces/:id/works')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'getWorkspaceWorks',
    summary:
      '워크스페이스에서 내가 들어간 프로젝트들의 지금 돌고 있는 일을 내놓아요. 먼저 시작한 것부터예요.',
  })
  @ApiOkResponse({ type: [OverviewWorkDto] })
  getWorkspaceWorks(@Param('id') id: string): Promise<OverviewWork[]> {
    return this.overviewService.works(id, actor());
  }

  @Get('notices')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'getNotices',
    summary: '지난번에 물은 뒤로 나를 기다리게 된 일과, 내가 결정할 차례인 것의 수를 내놓아요.',
  })
  @ApiQuery({ name: 'after', type: Number, required: false, description: '지난번에 받은 `cursor`예요.' })
  @ApiOkResponse({ type: OverviewNoticesDto })
  getNotices(@Query('after', AFTER) after?: number): Promise<OverviewNoticesResponse> {
    return this.overviewService.notices(actor(), after);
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

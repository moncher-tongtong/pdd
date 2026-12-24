import { Controller, Sse, UseGuards } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, ApiOperation, ApiTags, getSchemaPath } from '@nestjs/swagger';
import { interval, map, merge, takeWhile } from 'rxjs';
import type { Observable } from 'rxjs';
import { actor } from '../account/account.service.js';
import { TeamGuard } from '../team/team.guard.js';
import { TeamService } from '../team/team.service.js';
import { BEAT_MILLISECONDS } from './constants/live.constant.js';
import { ChangeDto } from './dto/live.dto.js';
import { LiveService } from './live.service.js';

@ApiTags('live')
@Controller('api/live')
@UseGuards(TeamGuard)
export class LiveController {
  constructor(
    private readonly liveService: LiveService,
    private readonly teamService: TeamService,
  ) {}

  /** GET /api/live 로 바뀐 것을 알려요. 팀에서 빠진 사람에게는 바로 끊어요. */
  @Sse()
  @ApiOperation({ operationId: 'getLive', summary: '무엇이 바뀌었는지 이어서 알려요.' })
  @ApiExtraModels(ChangeDto)
  @ApiOkResponse({ content: { 'text/event-stream': { schema: { $ref: getSchemaPath(ChangeDto) } } } })
  streamTopics(): Observable<MessageEvent> {
    const me = actor();
    return merge(
      this.liveService.topics.pipe(map((topic) => ({ data: { topic } satisfies ChangeDto }))),
      interval(BEAT_MILLISECONDS).pipe(map(() => ({ type: 'beat', data: '' }))),
    ).pipe(takeWhile(() => this.teamService.member(me) !== undefined));
  }
}

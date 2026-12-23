import { Controller, Sse, UseGuards } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { interval, map, merge } from 'rxjs';
import type { Observable } from 'rxjs';
import { TeamGuard } from '../team/team.guard.js';
import { BEAT_MILLISECONDS } from './constants/live.constant.js';
import { LiveService } from './live.service.js';

@Controller('api/live')
@UseGuards(TeamGuard)
export class LiveController {
  constructor(private readonly liveService: LiveService) {}

  /** GET /api/live 로 바뀐 것의 주제를 `data`에 적어 알려요. */
  // 알리는 흐름이라 요청과 응답으로 적을 수 없어서 OpenAPI에서는 빼요.
  @Sse()
  @ApiExcludeEndpoint()
  streamTopics(): Observable<MessageEvent> {
    return merge(
      this.liveService.topics.pipe(map((topic) => ({ data: topic }))),
      interval(BEAT_MILLISECONDS).pipe(map(() => ({ type: 'beat', data: '' }))),
    );
  }
}

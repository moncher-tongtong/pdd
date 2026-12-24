import { Body, Controller, HttpCode, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { MuteDto } from './dto/mute.dto.js';
import { NoticeService } from './notice.service.js';

/** 알림은 모든 프로젝트의 것을 모아 `overview`가 내주고, 껐는지는 `directory`가 프로젝트마다 내줘요. */
@ApiTags('notice')
@Controller('api/mute')
@UseGuards(TeamGuard)
export class NoticeController {
  constructor(private readonly noticeService: NoticeService) {}

  @Put()
  @HttpCode(204)
  @ApiOperation({
    operationId: 'putMute',
    summary: '이 프로젝트의 알림을 끄거나 켜요. 꺼도 결정할 일의 수에는 들어가요.',
  })
  @ApiBody({ type: MuteDto })
  @ApiNoContentResponse()
  putMute(@Body() body: unknown): void {
    this.noticeService.mute(body);
  }
}

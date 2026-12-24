import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { MuteDto } from './dto/mute.dto.js';
import { NoticeService } from './notice.service.js';

/** 알림은 모든 프로젝트의 것을 모아 `overview`가 내줘요. */
@ApiTags('notice')
@Controller('api/mute')
@UseGuards(TeamGuard)
export class NoticeController {
  constructor(private readonly noticeService: NoticeService) {}

  @Get()
  @ApiOperation({ operationId: 'getMute', summary: '내가 이 프로젝트의 알림을 껐는지 내놓아요.' })
  @ApiOkResponse({ type: MuteDto })
  getMute(): MuteDto {
    return { muted: this.noticeService.isMuted() };
  }

  @Put()
  @ApiOperation({
    operationId: 'putMute',
    summary: '이 프로젝트의 알림을 끄거나 켜요. 꺼도 결정할 일의 수에는 들어가요.',
  })
  @ApiBody({ type: MuteDto })
  @ApiOkResponse({ type: MuteDto })
  putMute(@Body() body: unknown): MuteDto {
    this.noticeService.mute(body);
    return this.getMute();
  }
}

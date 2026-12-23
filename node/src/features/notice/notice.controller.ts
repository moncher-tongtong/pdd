import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { NoticeDto } from './dto/notice.dto.js';
import type { Notice } from './entities/notice.entity.js';
import { NoticeService } from './notice.service.js';

@ApiTags('notice')
@Controller('api/notices')
@UseGuards(TeamGuard)
export class NoticeController {
  constructor(private readonly noticeService: NoticeService) {}

  /** GET /api/notices 로 지금 나를 기다리는 일을 내줘요. */
  @Get()
  @ApiOperation({ operationId: 'getNotices', summary: '지금 나를 기다리는 일을 내놓아요.' })
  @ApiOkResponse({ type: [NoticeDto] })
  getNotices(): Notice[] {
    return this.noticeService.list();
  }
}

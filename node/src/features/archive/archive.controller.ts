import { Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { actor } from '../account/account.service.js';
import { TeamGuard } from '../team/team.guard.js';
import { ArchiveService } from './archive.service.js';

@ApiTags('archive')
@Controller('api/projects/:id/archive')
@UseGuards(TeamGuard)
export class ArchiveController {
  constructor(private readonly archiveService: ArchiveService) {}

  @Post()
  @HttpCode(204)
  @ApiOperation({
    operationId: 'postArchive',
    summary: '프로젝트를 보관해서 되살릴 때까지 아무도 볼 수 없게 해요. 하고 있는 일이 있으면 받지 않아요.',
  })
  @ApiNoContentResponse()
  postArchive(@Param('id') id: string): Promise<void> {
    return this.archiveService.archive(id, actor());
  }
}

import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { DirectWorkDto, DirectWorkFormDto } from './dto/request-intake.dto.js';
import type { DirectWorkResponse } from './interfaces/request-intake-response.interface.js';
import { RequestIntakeService } from './request-intake.service.js';

@ApiTags('request-intake')
@Controller('api/requests')
@UseGuards(TeamGuard)
export class RequestIntakeController {
  constructor(private readonly requestIntakeService: RequestIntakeService) {}

  @Get('direct')
  @ApiOperation({
    operationId: 'getDirectWorks',
    summary: '바로 시작한 작업을 나중에 시작한 것부터 내놓아요.',
  })
  @ApiOkResponse({ type: [DirectWorkDto] })
  getDirectWorks(): DirectWorkResponse[] {
    return this.requestIntakeService.list();
  }

  @Post('direct')
  @ApiOperation({ operationId: 'postDirectWork', summary: '아이디어 없이 작업을 바로 시작해요.' })
  @ApiBody({ type: DirectWorkFormDto })
  @ApiCreatedResponse({ type: DirectWorkDto })
  postDirectWork(@Body() body: unknown): DirectWorkResponse {
    return this.requestIntakeService.start(body);
  }

  @Put('direct/:id/participants/me')
  @ApiOperation({ operationId: 'putWorkParticipant', summary: '함께 확정할 참여자로 등록해요.' })
  @ApiOkResponse({ type: DirectWorkDto })
  putWorkParticipant(@Param('id') id: string): DirectWorkResponse {
    return this.requestIntakeService.join(id);
  }

  @Delete('direct/:id/participants/me')
  @ApiOperation({ operationId: 'deleteWorkParticipant', summary: '참여를 그만둬요.' })
  @ApiOkResponse({ type: DirectWorkDto })
  deleteWorkParticipant(@Param('id') id: string): DirectWorkResponse {
    return this.requestIntakeService.leave(id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteRequest', summary: 'PRD와 대화, 만들던 것을 지워요.' })
  @ApiNoContentResponse()
  deleteRequest(@Param('id') id: string): Promise<void> {
    return this.requestIntakeService.remove(id);
  }
}

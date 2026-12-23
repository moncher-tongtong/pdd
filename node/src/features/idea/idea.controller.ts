import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { IdeaDto, IdeaProposalDto, OpinionFormDto } from './dto/idea.dto.js';
import { IdeaService } from './idea.service.js';
import type { IdeaResponse } from './interfaces/idea-response.interface.js';

/** 무엇을 바꾸든 바뀐 아이디어를 내줘요. */
@ApiTags('idea')
@Controller('api/ideas')
@UseGuards(TeamGuard)
export class IdeaController {
  constructor(private readonly ideaService: IdeaService) {}

  @Get()
  @ApiOperation({ operationId: 'getIdeas', summary: '아이디어를 나중에 올린 것부터 내놓아요.' })
  @ApiOkResponse({ type: [IdeaDto] })
  getIdeas(): IdeaResponse[] {
    return this.ideaService.list();
  }

  @Post()
  @ApiOperation({ operationId: 'postIdea', summary: '아이디어를 올려요.' })
  @ApiBody({ type: IdeaProposalDto })
  @ApiCreatedResponse({ type: IdeaDto })
  postIdea(@Body() body: unknown): IdeaResponse {
    return this.ideaService.propose(body);
  }

  @Post(':id/opinions')
  @ApiOperation({ operationId: 'postOpinion', summary: '의견을 더해요.' })
  @ApiBody({ type: OpinionFormDto })
  @ApiCreatedResponse({ type: IdeaDto })
  postOpinion(@Param('id') id: string, @Body() body: unknown): IdeaResponse {
    return this.ideaService.addOpinion(id, body);
  }

  @Delete(':id/opinions/:opinion')
  @ApiOperation({ operationId: 'deleteOpinion', summary: '의견을 PRD로 넘기지 않게 빼요. 적은 것은 남아요.' })
  @ApiOkResponse({ type: IdeaDto })
  deleteOpinion(@Param('id') id: string, @Param('opinion', ParseIntPipe) opinion: number): IdeaResponse {
    return this.ideaService.dropOpinion(id, opinion, true);
  }

  @Put(':id/opinions/:opinion')
  @ApiOperation({ operationId: 'putOpinion', summary: '뺀 의견을 다시 넣어요.' })
  @ApiOkResponse({ type: IdeaDto })
  putOpinion(@Param('id') id: string, @Param('opinion', ParseIntPipe) opinion: number): IdeaResponse {
    return this.ideaService.dropOpinion(id, opinion, false);
  }

  @Put(':id/participants/me')
  @ApiOperation({ operationId: 'putParticipant', summary: '참여자로 등록해요.' })
  @ApiOkResponse({ type: IdeaDto })
  putParticipant(@Param('id') id: string): IdeaResponse {
    return this.ideaService.join(id);
  }

  @Delete(':id/participants/me')
  @ApiOperation({ operationId: 'deleteParticipant', summary: '참여를 그만둬요.' })
  @ApiOkResponse({ type: IdeaDto })
  deleteParticipant(@Param('id') id: string): IdeaResponse {
    return this.ideaService.leave(id);
  }

  @Post(':id/summary')
  @HttpCode(200)
  @ApiOperation({ operationId: 'postSummary', summary: '아이디어를 다시 정리해요.' })
  @ApiOkResponse({ type: IdeaDto })
  postSummary(@Param('id') id: string): IdeaResponse {
    return this.ideaService.summarize(id);
  }

  @Post(':id/confirmation')
  @ApiOperation({ operationId: 'postConfirmation', summary: '컨펌하고 PRD를 쓰기 시작해요.' })
  @ApiCreatedResponse({ type: IdeaDto })
  postConfirmation(@Param('id') id: string): IdeaResponse {
    return this.ideaService.confirm(id);
  }
}

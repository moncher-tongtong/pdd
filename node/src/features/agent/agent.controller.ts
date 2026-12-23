import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { AgentService } from './agent.service.js';
import { AgentDto, AgentFormDto } from './dto/agent.dto.js';
import type { AgentResponse } from './interfaces/agent-response.interface.js';

@ApiTags('agent')
@Controller('api/agent')
@UseGuards(TeamGuard)
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Get()
  @ApiOperation({ operationId: 'getAgent', summary: '고른 에이전트와 고를 수 있는 에이전트를 내놓아요.' })
  @ApiOkResponse({ type: AgentDto })
  getAgent(): Promise<AgentResponse> {
    return this.agentService.find();
  }

  @Put()
  @ApiOperation({
    operationId: 'putAgent',
    summary: '일을 맡길 에이전트를 골라요. 하고 있던 일은 하던 에이전트가 마쳐요.',
  })
  @ApiBody({ type: AgentFormDto })
  @ApiOkResponse({ type: AgentDto })
  putAgent(@Body() body: unknown): Promise<AgentResponse> {
    return this.agentService.choose(body);
  }
}

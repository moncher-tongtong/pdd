import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { AgentService } from './agent.service.js';
import { AgentDto, AgentSettingFormDto } from './dto/agent.dto.js';
import type { AgentResponse } from './interfaces/agent-response.interface.js';

@ApiTags('agent')
@Controller('api/agent')
@UseGuards(TeamGuard)
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Get()
  @ApiOperation({
    operationId: 'getAgent',
    summary: '일마다 프로젝트와 내가 정한 AI 설정과, 고를 수 있는 에이전트를 내놓아요.',
  })
  @ApiOkResponse({ type: AgentDto })
  getAgent(): Promise<AgentResponse> {
    return this.agentService.find();
  }

  @Put()
  @ApiOperation({
    operationId: 'putAgent',
    summary: '프로젝트의 일 하나를 어느 에이전트에게 어떻게 맡길지 정해요. 하고 있던 일은 하던 대로 마쳐요.',
  })
  @ApiBody({ type: AgentSettingFormDto })
  @ApiOkResponse({ type: AgentDto })
  putAgent(@Body() body: unknown): Promise<AgentResponse> {
    return this.agentService.choose(body);
  }

  @Put('mine')
  @ApiOperation({
    operationId: 'putMyAgent',
    summary: '일 하나를 내가 시켰을 때만 쓸 AI 설정을 정해요. `choice`가 없으면 프로젝트의 것을 따라요.',
  })
  @ApiBody({ type: AgentSettingFormDto })
  @ApiOkResponse({ type: AgentDto })
  putMyAgent(@Body() body: unknown): Promise<AgentResponse> {
    return this.agentService.chooseMine(body);
  }
}

import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { TASK_KINDS } from './constants/team.constant.js';
import { MemberFormDto, PolicyFormDto, QuorumFormDto, RoleFormDto, TeamDto } from './dto/team.dto.js';
import type { TeamResponse } from './interfaces/team-response.interface.js';
import { TeamGuard } from './team.guard.js';
import { TeamService } from './team.service.js';

/** 무엇을 바꾸든 바뀐 팀 전체를 내줘요. */
@ApiTags('team')
@Controller('api/team')
@UseGuards(TeamGuard)
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get()
  @ApiOperation({ operationId: 'getTeam', summary: '사람과 역할, 결정 표를 내놓아요.' })
  @ApiOkResponse({ type: TeamDto })
  getTeam(): TeamResponse {
    return this.teamService.find();
  }

  @Post('roles')
  @ApiOperation({ operationId: 'postRole', summary: '역할을 더해요.' })
  @ApiBody({ type: RoleFormDto })
  @ApiCreatedResponse({ type: TeamDto })
  postRole(@Body() body: unknown): TeamResponse {
    return this.teamService.addRole(body);
  }

  @Put('roles/:id')
  @ApiOperation({ operationId: 'putRole', summary: '역할의 이름을 바꿔요.' })
  @ApiBody({ type: RoleFormDto })
  @ApiOkResponse({ type: TeamDto })
  putRole(@Param('id') id: string, @Body() body: unknown): TeamResponse {
    return this.teamService.editRole(id, body);
  }

  @Delete('roles/:id')
  @ApiOperation({ operationId: 'deleteRole', summary: '역할을 지우고 맡은 사람에게서도 빼요.' })
  @ApiOkResponse({ type: TeamDto })
  deleteRole(@Param('id') id: string): TeamResponse {
    return this.teamService.removeRole(id);
  }

  @Post('members')
  @ApiOperation({ operationId: 'postMember', summary: '사람을 더해요.' })
  @ApiBody({ type: MemberFormDto })
  @ApiCreatedResponse({ type: TeamDto })
  postMember(@Body() body: unknown): TeamResponse {
    return this.teamService.addMember(body);
  }

  @Put('members/:id')
  @ApiOperation({ operationId: 'putMember', summary: '사람의 이름과 역할을 바꿔요.' })
  @ApiBody({ type: MemberFormDto })
  @ApiOkResponse({ type: TeamDto })
  putMember(@Param('id') id: string, @Body() body: unknown): TeamResponse {
    return this.teamService.editMember(id, body);
  }

  @Delete('members/:id')
  @ApiOperation({ operationId: 'deleteMember', summary: '사람을 빼요.' })
  @ApiOkResponse({ type: TeamDto })
  deleteMember(@Param('id') id: string): TeamResponse {
    return this.teamService.removeMember(id);
  }

  @Put('policies/:kind')
  @ApiOperation({ operationId: 'putPolicy', summary: '그 결정을 어느 역할이 몇 명 하는지 정해요.' })
  @ApiParam({ name: 'kind', enum: TASK_KINDS, enumName: 'TaskKind' })
  @ApiBody({ type: PolicyFormDto })
  @ApiOkResponse({ type: TeamDto })
  putPolicy(@Param('kind') kind: string, @Body() body: unknown): TeamResponse {
    return this.teamService.editPolicy(kind, body);
  }

  @Put('idea-quorum')
  @ApiOperation({
    operationId: 'putIdeaQuorum',
    summary: '아이디어를 컨펌할 때 참여자가 몇 명 모여야 하는지 정해요.',
  })
  @ApiBody({ type: QuorumFormDto })
  @ApiOkResponse({ type: TeamDto })
  putIdeaQuorum(@Body() body: unknown): TeamResponse {
    return this.teamService.editIdeaQuorum(body);
  }
}

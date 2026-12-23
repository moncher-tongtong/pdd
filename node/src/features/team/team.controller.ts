import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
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

  @Post('policies')
  @ApiOperation({ operationId: 'postPolicy', summary: '역할에게 넘기는 결정을 더해요.' })
  @ApiBody({ type: PolicyFormDto })
  @ApiCreatedResponse({ type: TeamDto })
  postPolicy(@Body() body: unknown): TeamResponse {
    return this.teamService.addPolicy(body);
  }

  @Put('policies/:id')
  @ApiOperation({ operationId: 'putPolicy', summary: '언제 넘기고 어느 역할이 몇 명 결정하는지 바꿔요.' })
  @ApiBody({ type: PolicyFormDto })
  @ApiOkResponse({ type: TeamDto })
  putPolicy(@Param('id') id: string, @Body() body: unknown): TeamResponse {
    return this.teamService.editPolicy(id, body);
  }

  @Delete('policies/:id')
  @ApiOperation({ operationId: 'deletePolicy', summary: '역할에게 넘기는 결정을 지워요.' })
  @ApiOkResponse({ type: TeamDto })
  deletePolicy(@Param('id') id: string): TeamResponse {
    return this.teamService.removePolicy(id);
  }

  @Put('idea-quorum')
  @ApiOperation({
    operationId: 'putIdeaQuorum',
    summary: '아이디어를 컨펌하거나 바로 시작한 작업을 확정할 때 참여자가 몇 명 모여야 하는지 정해요.',
  })
  @ApiBody({ type: QuorumFormDto })
  @ApiOkResponse({ type: TeamDto })
  putIdeaQuorum(@Body() body: unknown): TeamResponse {
    return this.teamService.editIdeaQuorum(body);
  }
}

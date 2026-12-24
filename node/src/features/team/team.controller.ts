import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InviteDto } from '../account/dto/account.dto.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import {
  MemberFormDto,
  NewMemberDto,
  PolicyFormDto,
  QuorumFormDto,
  RoleFormDto,
  SeatFormDto,
  TeamDto,
  TeamPeopleDto,
} from './dto/team.dto.js';
import type {
  NewMemberResponse,
  TeamPeopleResponse,
  TeamResponse,
} from './interfaces/team-response.interface.js';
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
  @ApiOperation({ operationId: 'postMember', summary: '이 서버를 처음 쓰는 사람을 더해요.' })
  @ApiBody({ type: MemberFormDto })
  @ApiCreatedResponse({ type: NewMemberDto })
  postMember(@Body() body: unknown): NewMemberResponse {
    return this.teamService.addMember(body);
  }

  @Put('members/:id')
  @ApiOperation({
    operationId: 'putMember',
    summary: '사람이 맡은 일을 바꾸거나, 워크스페이스에 있는 사람을 더해요.',
  })
  @ApiBody({ type: SeatFormDto })
  @ApiOkResponse({ type: TeamDto })
  putMember(@Param('id') id: string, @Body() body: unknown): TeamResponse {
    return this.teamService.editMember(id, body);
  }

  @Delete('members/:id')
  @ApiOperation({ operationId: 'deleteMember', summary: '사람을 빼거나 내가 나가요.' })
  @ApiOkResponse({ type: TeamDto })
  deleteMember(@Param('id') id: string): TeamResponse {
    return this.teamService.removeMember(id);
  }

  @Get('people')
  @ApiOperation({
    operationId: 'getPeople',
    summary: '팀의 사람과 그 사람의 계정, 더할 수 있는 사람을 내놓아요.',
  })
  @ApiOkResponse({ type: TeamPeopleDto })
  getPeople(): TeamPeopleResponse {
    return this.teamService.people();
  }

  @Post('members/:id/invite')
  @ApiOperation({ operationId: 'postInvite', summary: '팀에 더한 사람이 계정을 만들 초대 코드를 만들어요.' })
  @ApiCreatedResponse({ type: InviteDto })
  postInvite(@Param('id') id: string): InviteResponse {
    return this.teamService.invite(id);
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

import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InviteDto } from '../account/dto/account.dto.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import { TeamGuard } from '../team/team.guard.js';
import {
  GradeFormDto,
  MembershipDto,
  NameFormDto,
  NewPersonDto,
  WorkspaceFormDto,
} from './dto/membership.dto.js';
import type { MembershipResponse, NewPersonResponse } from './interfaces/membership-response.interface.js';
import { MembershipService } from './membership.service.js';

/** 무엇을 바꾸든 바뀐 워크스페이스 전체를 내줘요. */
@ApiTags('membership')
@Controller('api/workspaces')
@UseGuards(TeamGuard)
export class MembershipController {
  constructor(private readonly membershipService: MembershipService) {}

  @Post()
  @ApiOperation({
    operationId: 'postWorkspace',
    summary: '워크스페이스를 만들고 그 관리자가 돼요. 서버를 띄운 사람만 만들어요.',
  })
  @ApiBody({ type: WorkspaceFormDto })
  @ApiCreatedResponse({ type: MembershipDto })
  postWorkspace(@Body() body: unknown): MembershipResponse {
    return this.membershipService.create(body);
  }

  @Get(':id')
  @ApiOperation({ operationId: 'getWorkspace', summary: '워크스페이스의 사람과 프로젝트를 내놓아요.' })
  @ApiOkResponse({ type: MembershipDto })
  getWorkspace(@Param('id') id: string): MembershipResponse {
    return this.membershipService.find(id);
  }

  @Put(':id')
  @ApiOperation({ operationId: 'putWorkspace', summary: '워크스페이스의 이름을 정해요.' })
  @ApiBody({ type: NameFormDto })
  @ApiOkResponse({ type: MembershipDto })
  putWorkspace(@Param('id') id: string, @Body() body: unknown): MembershipResponse {
    return this.membershipService.rename(id, body);
  }

  @Post(':id/people')
  @ApiOperation({ operationId: 'postPerson', summary: '이 서버를 처음 쓰는 사람을 더해요.' })
  @ApiBody({ type: NameFormDto })
  @ApiCreatedResponse({ type: NewPersonDto })
  postPerson(@Param('id') id: string, @Body() body: unknown): NewPersonResponse {
    return this.membershipService.add(id, body);
  }

  @Put(':id/people/:person')
  @ApiOperation({
    operationId: 'putPerson',
    summary: '관리자로 올리거나 내려요. 손님이면 구성원이 돼요.',
  })
  @ApiBody({ type: GradeFormDto })
  @ApiOkResponse({ type: MembershipDto })
  putPerson(
    @Param('id') id: string,
    @Param('person') person: string,
    @Body() body: unknown,
  ): MembershipResponse {
    return this.membershipService.regrade(id, person, body);
  }

  @Delete(':id/people/:person')
  @ApiOperation({
    operationId: 'deletePerson',
    summary: '워크스페이스와 그 안의 모든 프로젝트에서 내보내요.',
  })
  @ApiOkResponse({ type: MembershipDto })
  deletePerson(@Param('id') id: string, @Param('person') person: string): MembershipResponse {
    return this.membershipService.remove(id, person);
  }

  @Post(':id/people/:person/invite')
  @ApiOperation({ operationId: 'postPersonInvite', summary: '더한 사람이 계정을 만들 초대 코드를 만들어요.' })
  @ApiCreatedResponse({ type: InviteDto })
  postPersonInvite(@Param('id') id: string, @Param('person') person: string): InviteResponse {
    return this.membershipService.invite(id, person);
  }
}

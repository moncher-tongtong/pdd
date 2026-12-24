import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InviteDto } from '../account/dto/account.dto.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import { NameFormDto } from '../membership/dto/membership.dto.js';
import { TeamGuard } from '../team/team.guard.js';
import { OrganizationDto } from './dto/organization.dto.js';
import type { OrganizationResponse } from './interfaces/organization-response.interface.js';
import { OrganizationService } from './organization.service.js';

/** 무엇을 바꾸든 바뀐 조직 전체를 내줘요. */
@ApiTags('organization')
@Controller('api/organizations/:id')
@UseGuards(TeamGuard)
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Get()
  @ApiOperation({
    operationId: 'getOrganization',
    summary: '조직의 이름과 모든 사람을 내놓아요. 서버를 띄운 사람만 봐요.',
  })
  @ApiOkResponse({ type: OrganizationDto })
  getOrganization(@Param('id') id: string): OrganizationResponse {
    return this.organizationService.find(id);
  }

  @Put()
  @ApiOperation({ operationId: 'putOrganization', summary: '조직의 이름을 바꿔요.' })
  @ApiBody({ type: NameFormDto })
  @ApiOkResponse({ type: OrganizationDto })
  putOrganization(@Param('id') id: string, @Body() body: unknown): OrganizationResponse {
    return this.organizationService.rename(id, body);
  }

  @Delete('people/:person')
  @ApiOperation({
    operationId: 'deleteOrganizationPerson',
    summary: '모든 워크스페이스와 프로젝트에서 한꺼번에 내보내요. 보관한 프로젝트에서도 빠져요.',
  })
  @ApiOkResponse({ type: OrganizationDto })
  deleteOrganizationPerson(@Param('id') id: string, @Param('person') person: string): OrganizationResponse {
    return this.organizationService.remove(id, person);
  }

  @Post('people/:person/invite')
  @ApiOperation({
    operationId: 'postOrganizationInvite',
    summary: '계정을 만들거나 비밀번호를 다시 정할 초대 코드를 만들어요.',
  })
  @ApiCreatedResponse({ type: InviteDto })
  postOrganizationInvite(@Param('id') id: string, @Param('person') person: string): InviteResponse {
    return this.organizationService.invite(id, person);
  }
}

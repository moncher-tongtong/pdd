import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InviteDto } from '../account/dto/account.dto.js';
import type { InviteResponse } from '../account/interfaces/account-response.interface.js';
import { GradeFormDto, NameFormDto } from '../membership/dto/membership.dto.js';
import { TeamGuard } from '../team/team.guard.js';
import { NewOrganizationDto, OrganizationDto } from './dto/organization.dto.js';
import type {
  NewOrganizationResponse,
  OrganizationResponse,
} from './interfaces/organization-response.interface.js';
import { OrganizationService } from './organization.service.js';

/** 있는 조직은 무엇을 바꾸든 바뀐 조직 전체를 내줘요. */
@ApiTags('organization')
@Controller('api/organizations')
@UseGuards(TeamGuard)
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Post()
  @ApiOperation({
    operationId: 'postOrganization',
    summary: '조직과 이름이 같은 워크스페이스를 함께 만들고 두 곳의 관리자가 돼요.',
  })
  @ApiBody({ type: NameFormDto })
  @ApiCreatedResponse({ type: NewOrganizationDto })
  postOrganization(@Body() body: unknown): NewOrganizationResponse {
    return this.organizationService.create(body);
  }

  @Get(':id')
  @ApiOperation({
    operationId: 'getOrganization',
    summary: '조직의 이름과 모든 사람을 내놓아요. 조직의 관리자만 봐요.',
  })
  @ApiOkResponse({ type: OrganizationDto })
  getOrganization(@Param('id') id: string): OrganizationResponse {
    return this.organizationService.find(id);
  }

  @Put(':id')
  @ApiOperation({ operationId: 'putOrganization', summary: '조직의 이름을 바꿔요.' })
  @ApiBody({ type: NameFormDto })
  @ApiOkResponse({ type: OrganizationDto })
  putOrganization(@Param('id') id: string, @Body() body: unknown): OrganizationResponse {
    return this.organizationService.rename(id, body);
  }

  @Put(':id/people/:person')
  @ApiOperation({
    operationId: 'putOrganizationPerson',
    summary:
      '조직의 관리자로 올리거나 내려요. 올리면 모든 워크스페이스의 관리자가 되고, 내려도 그 자리는 그대로예요.',
  })
  @ApiBody({ type: GradeFormDto })
  @ApiOkResponse({ type: OrganizationDto })
  putOrganizationPerson(
    @Param('id') id: string,
    @Param('person') person: string,
    @Body() body: unknown,
  ): OrganizationResponse {
    return this.organizationService.regrade(id, person, body);
  }

  @Delete(':id/people/:person')
  @ApiOperation({
    operationId: 'deleteOrganizationPerson',
    summary: '모든 워크스페이스와 프로젝트에서 한꺼번에 내보내요. 보관한 프로젝트에서도 빠져요.',
  })
  @ApiOkResponse({ type: OrganizationDto })
  deleteOrganizationPerson(@Param('id') id: string, @Param('person') person: string): OrganizationResponse {
    return this.organizationService.remove(id, person);
  }

  @Post(':id/people/:person/invite')
  @ApiOperation({
    operationId: 'postOrganizationInvite',
    summary: '더한 사람이 들어올 초대 코드를 만들어요.',
  })
  @ApiCreatedResponse({ type: InviteDto })
  postOrganizationInvite(@Param('id') id: string, @Param('person') person: string): InviteResponse {
    return this.organizationService.invite(id, person);
  }
}

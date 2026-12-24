import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AdminGuard, CurrentOperator } from './admin.guard.js';
import { AdminSessionService } from './admin-session.service.js';
import { AdminService } from './admin.service.js';
import { OPERATOR_COOKIE } from './constants/admin.constant.js';
import {
  AdminOrganizationDto,
  AdminPersonDto,
  AdminSwitchDto,
  AuditDto,
  OperatorDto,
  OrganizationDeletionFormDto,
  OrganizationSwitchFormDto,
  PersonDeletionFormDto,
  SuspensionFormDto,
  SwitchFormDto,
} from './dto/admin.dto.js';
import type {
  AdminOrganization,
  AdminPerson,
  AdminSwitch,
  Audit,
  Operator,
} from './entities/admin.entity.js';

@ApiTags('admin')
@Controller('api')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminSessionService: AdminSessionService,
  ) {}

  @Get('operator')
  @ApiOperation({ operationId: 'getOperator', summary: '로그인한 운영자를 내놓아요.' })
  @ApiOkResponse({ type: OperatorDto })
  getOperator(@CurrentOperator() { login }: Operator): OperatorDto {
    return { login };
  }

  @Delete('operator')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteOperator', summary: '로그아웃해요.' })
  @ApiNoContentResponse()
  deleteOperator(@Req() request: Request, @Res({ passthrough: true }) response: Response): void {
    this.adminSessionService.close(request);
    response.clearCookie(OPERATOR_COOKIE);
  }

  @Get('organizations')
  @ApiOperation({ operationId: 'getOrganizations', summary: '모든 조직을 내놓아요. 먼저 만든 것부터예요.' })
  @ApiOkResponse({ type: [AdminOrganizationDto] })
  getOrganizations(): AdminOrganization[] {
    return this.adminService.organizations();
  }

  @Put('organizations/:id/suspension')
  @ApiOperation({
    operationId: 'putOrganizationSuspension',
    summary: '조직을 멈추거나 되살려요. 멈춘 조직의 사람은 조직의 이름만 봐요.',
  })
  @ApiBody({ type: SuspensionFormDto })
  @ApiOkResponse({ type: AdminOrganizationDto })
  putOrganizationSuspension(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentOperator() operator: Operator,
  ): Promise<AdminOrganization> {
    return this.adminService.setOrganizationSuspension(id, body, operator);
  }

  @Post('organizations/:id/deletion')
  @HttpCode(204)
  @ApiOperation({
    operationId: 'postOrganizationDeletion',
    summary: '멈춘 조직과 그 안의 모든 것을 지워요. 되돌릴 수 없어요.',
  })
  @ApiBody({ type: OrganizationDeletionFormDto })
  @ApiNoContentResponse()
  postOrganizationDeletion(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentOperator() operator: Operator,
  ): Promise<void> {
    return this.adminService.deleteOrganization(id, body, operator);
  }

  @Get('people')
  @ApiOperation({
    operationId: 'getPeople',
    summary: '로그인한 적이 있는 모든 사람을 내놓아요. 먼저 들어온 사람부터예요.',
  })
  @ApiOkResponse({ type: [AdminPersonDto] })
  getPeople(): AdminPerson[] {
    return this.adminService.people();
  }

  @Put('people/:id/suspension')
  @ApiOperation({
    operationId: 'putPersonSuspension',
    summary: '사람을 멈추거나 되살려요. 멈춘 사람은 바로 로그아웃되고 다시 로그인하지 못해요.',
  })
  @ApiBody({ type: SuspensionFormDto })
  @ApiOkResponse({ type: AdminPersonDto })
  putPersonSuspension(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentOperator() operator: Operator,
  ): AdminPerson {
    return this.adminService.setPersonSuspension(id, body, operator);
  }

  @Post('people/:id/deletion')
  @HttpCode(204)
  @ApiOperation({
    operationId: 'postPersonDeletion',
    summary: '어느 조직에도 없는 멈춘 사람을 지워요. 같은 GitHub 계정으로 새로 들어올 수 있어요.',
  })
  @ApiBody({ type: PersonDeletionFormDto })
  @ApiNoContentResponse()
  postPersonDeletion(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentOperator() operator: Operator,
  ): void {
    this.adminService.deletePerson(id, body, operator);
  }

  @Get('switches')
  @ApiOperation({
    operationId: 'getSwitches',
    summary: '끄고 켤 수 있는 기능과, 모두에게나 조직마다 켜 두었는지를 내놓아요.',
  })
  @ApiOkResponse({ type: [AdminSwitchDto] })
  getSwitches(): AdminSwitch[] {
    return this.adminService.switches();
  }

  @Put('switches/:id')
  @ApiOperation({
    operationId: 'putSwitch',
    summary: '기능을 모두에게 끄거나 켜요. 따로 정한 조직은 그대로예요.',
  })
  @ApiBody({ type: SwitchFormDto })
  @ApiOkResponse({ type: AdminSwitchDto })
  putSwitch(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentOperator() operator: Operator,
  ): AdminSwitch {
    return this.adminService.setSwitch(id, body, operator);
  }

  @Put('switches/:id/organizations/:organization')
  @ApiOperation({
    operationId: 'putOrganizationSwitch',
    summary: '기능을 한 조직에만 끄거나 켜요. 따로 정한 것을 거두면 모두와 같아져요.',
  })
  @ApiBody({ type: OrganizationSwitchFormDto })
  @ApiOkResponse({ type: AdminSwitchDto })
  putOrganizationSwitch(
    @Param('id') id: string,
    @Param('organization') organization: string,
    @Body() body: unknown,
    @CurrentOperator() operator: Operator,
  ): AdminSwitch {
    return this.adminService.setOrganizationSwitch(id, organization, body, operator);
  }

  @Get('audit')
  @ApiOperation({
    operationId: 'getAudit',
    summary: '운영자가 바꾼 일을 나중에 한 것부터 200개까지 내놓아요.',
  })
  @ApiOkResponse({ type: [AuditDto] })
  getAudit(): Audit[] {
    return this.adminService.audits();
  }
}

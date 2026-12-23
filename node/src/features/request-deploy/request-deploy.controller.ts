import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import { DeployFormDto, RequestDeployDto } from './dto/request-deploy.dto.js';
import type { RequestDeployResponse } from './interfaces/request-deploy-response.interface.js';
import { RequestDeployService } from './request-deploy.service.js';

@ApiTags('request-deploy')
@Controller('api/requests/:id/deploy')
@UseGuards(TeamGuard)
export class RequestDeployController {
  constructor(private readonly requestDeployService: RequestDeployService) {}

  @Get()
  @ApiOperation({ operationId: 'getDeploy', summary: '만든 것을 어떻게 배포할지 내놓아요.' })
  @ApiOkResponse({ type: RequestDeployDto })
  getDeploy(@Param('id') id: string): RequestDeployResponse {
    return this.requestDeployService.find(id);
  }

  @Put()
  @ApiOperation({ operationId: 'putDeploy', summary: '승인을 기다리지 않고 배포할지 골라요.' })
  @ApiBody({ type: DeployFormDto })
  @ApiOkResponse({ type: RequestDeployDto })
  putDeploy(@Param('id') id: string, @Body() body: unknown): RequestDeployResponse {
    return this.requestDeployService.choose(id, body);
  }
}

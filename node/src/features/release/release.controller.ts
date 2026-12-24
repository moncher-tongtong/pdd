import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamGuard } from '../team/team.guard.js';
import {
  HostKeyFormDto,
  ReleaseDto,
  ReleaseSettingDto,
  ReleaseSettingFormDto,
  StoreKeyFormDto,
} from './dto/release.dto.js';
import type { ReleaseResponse, ReleaseSettingResponse } from './interfaces/release-response.interface.js';
import { ReleaseService } from './release.service.js';

@ApiTags('release')
@Controller('api/release')
@UseGuards(TeamGuard)
export class ReleaseController {
  constructor(private readonly releaseService: ReleaseService) {}

  @Get()
  @ApiOperation({
    operationId: 'getRelease',
    summary: '하고 있는 배포와 기다리는 기능, 나간 배포를 내놓아요.',
  })
  @ApiOkResponse({ type: ReleaseDto })
  getRelease(): ReleaseResponse {
    return this.releaseService.find();
  }

  @Post('retry')
  @ApiOperation({ operationId: 'postReleaseRetry', summary: '반려되거나 멈춘 배포를 다시 해요.' })
  @ApiCreatedResponse({ type: ReleaseDto })
  postReleaseRetry(): ReleaseResponse {
    return this.releaseService.retry();
  }

  @Post('requests/:id')
  @ApiOperation({
    operationId: 'postRelease',
    summary:
      '합친 기능을 배포해요. 심사하는 버전이 있으면 끝날 때까지 기다리고, 서버만 바뀌었으면 바로 나가요.',
  })
  @ApiCreatedResponse({ type: ReleaseDto })
  postRelease(@Param('id') id: string): ReleaseResponse {
    return this.releaseService.press(id);
  }

  @Delete('requests/:id')
  @ApiOperation({ operationId: 'deleteRelease', summary: '기다리는 기능을 배포에서 빼요.' })
  @ApiOkResponse({ type: ReleaseDto })
  deleteRelease(@Param('id') id: string): ReleaseResponse {
    return this.releaseService.withdraw(id);
  }

  @Get('setting')
  @ApiOperation({
    operationId: 'getReleaseSetting',
    summary: '배포 설정과 이은 열쇠로 배포할 수 있는 앱을 내놓아요.',
  })
  @ApiOkResponse({ type: ReleaseSettingDto })
  getReleaseSetting(): Promise<ReleaseSettingResponse> {
    return this.releaseService.findSetting();
  }

  @Put('key')
  @ApiOperation({
    operationId: 'putReleaseKey',
    summary: 'App Store Connect 열쇠를 확인하고 이은 Mac에 둬요. 서버에는 남기지 않아요.',
  })
  @ApiBody({ type: StoreKeyFormDto })
  @ApiOkResponse({ type: ReleaseSettingDto })
  putReleaseKey(@Body() body: unknown): Promise<ReleaseSettingResponse> {
    return this.releaseService.connect(body);
  }

  @Put('host')
  @ApiOperation({
    operationId: 'putReleaseHost',
    summary: '앱의 서버를 올릴 Fly.io의 토큰을 확인하고 이은 Mac에 둬요. 서버에는 남기지 않아요.',
  })
  @ApiBody({ type: HostKeyFormDto })
  @ApiOkResponse({ type: ReleaseSettingDto })
  putReleaseHost(@Body() body: unknown): Promise<ReleaseSettingResponse> {
    return this.releaseService.connectHost(body);
  }

  @Put('setting')
  @ApiOperation({ operationId: 'putReleaseSetting', summary: '배포할 앱과 스토어에 적을 것을 정해요.' })
  @ApiBody({ type: ReleaseSettingFormDto })
  @ApiOkResponse({ type: ReleaseSettingDto })
  putReleaseSetting(@Body() body: unknown): Promise<ReleaseSettingResponse> {
    return this.releaseService.change(body);
  }
}

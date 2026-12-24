import { Body, Controller, Delete, Get, HttpCode, Post, Put, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { Settings } from '../../settings.js';
import { cookieIn } from '../../utils/cookie.util.js';
import { OriginGuard, TeamGuard } from '../team/team.guard.js';
import { AccountService, acting, actor } from './account.service.js';
import { SESSION_COOKIE, SESSION_SECONDS } from './constants/account.constant.js';
import { AcceptanceDto, CodeFormDto, PersonFormDto, SessionDto, SignInFormDto } from './dto/account.dto.js';
import type { AcceptanceResponse, SessionResponse } from './interfaces/account-response.interface.js';

@ApiTags('account')
@Controller('api')
@UseGuards(OriginGuard)
export class AccountController {
  /** 웹사이트가 시켜서 부를 때는 실리지 않는 쿠키예요. */
  private readonly cookie: CookieOptions;

  constructor(
    private readonly accountService: AccountService,
    { url }: Settings,
  ) {
    this.cookie = { httpOnly: true, sameSite: 'strict', secure: url.startsWith('https:') };
  }

  @Get('session')
  @ApiOperation({ operationId: 'getSession', summary: '로그인했는지와 누구인지 내놓아요.' })
  @ApiOkResponse({ type: SessionDto })
  getSession(): SessionResponse {
    return this.accountService.session(acting.getStore()?.member);
  }

  @Post('session')
  @ApiOperation({ operationId: 'postSession', summary: 'GitHub에서 돌아온 앱이 받은 코드로 로그인해요.' })
  @ApiBody({ type: SignInFormDto })
  @ApiCreatedResponse({ type: SessionDto })
  postSession(@Body() body: unknown, @Res({ passthrough: true }) response: Response): SessionResponse {
    const { token, session } = this.accountService.signIn(body);
    response.cookie(SESSION_COOKIE, token, { ...this.cookie, maxAge: SESSION_SECONDS * 1000 });
    return session;
  }

  @Delete('session')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteSession', summary: '로그아웃해요.' })
  @ApiNoContentResponse()
  deleteSession(@Req() request: Request, @Res({ passthrough: true }) response: Response): void {
    const token = cookieIn(request, SESSION_COOKIE);
    if (token) this.accountService.logout(token);
    response.clearCookie(SESSION_COOKIE, this.cookie);
  }

  @Put('account')
  @UseGuards(TeamGuard)
  @ApiOperation({ operationId: 'putAccount', summary: '내 이름을 바꿔요.' })
  @ApiBody({ type: PersonFormDto })
  @ApiOkResponse({ type: SessionDto })
  putAccount(@Body() body: unknown): SessionResponse {
    return this.accountService.introduce(body, actor());
  }

  @Post('invites/accept')
  @HttpCode(200)
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'postAcceptance',
    summary: '초대받은 자리에 지금 로그인한 계정으로 들어가요.',
  })
  @ApiBody({ type: CodeFormDto })
  @ApiOkResponse({ type: AcceptanceDto })
  postAcceptance(@Body() body: unknown): AcceptanceResponse {
    return this.accountService.accept(body, actor());
  }
}

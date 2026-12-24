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
import { isLocal } from '../../utils/loopback.util.js';
import { OriginGuard, TeamGuard } from '../team/team.guard.js';
import { AccountService, acting, actor, tokenIn } from './account.service.js';
import { SESSION_SECONDS } from './constants/account.constant.js';
import {
  AcceptanceDto,
  AccountFormDto,
  CodeFormDto,
  LoginFormDto,
  PasswordFormDto,
  PersonFormDto,
  SessionDto,
} from './dto/account.dto.js';
import type {
  AcceptanceResponse,
  SessionResponse,
  SignedIn,
} from './interfaces/account-response.interface.js';

@ApiTags('account')
@Controller('api')
@UseGuards(OriginGuard)
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Get('session')
  @ApiOperation({ operationId: 'getSession', summary: '로그인했는지와 누구인지 내놓아요.' })
  @ApiOkResponse({ type: SessionDto })
  getSession(): SessionResponse {
    return this.accountService.session(acting.getStore()?.member);
  }

  @Post('session')
  @ApiOperation({ operationId: 'postSession', summary: '로그인해요.' })
  @ApiBody({ type: LoginFormDto })
  @ApiCreatedResponse({ type: SessionDto })
  async postSession(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    return this.kept(await this.accountService.login(body, addressOf(request)), request, response);
  }

  @Delete('session')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteSession', summary: '로그아웃해요.' })
  @ApiNoContentResponse()
  deleteSession(@Req() request: Request, @Res({ passthrough: true }) response: Response): void {
    this.accountService.logout(tokenIn(request, this.accountService.cookie));
    response.clearCookie(this.accountService.cookie, cookie(request));
  }

  @Post('account')
  @ApiOperation({ operationId: 'postAccount', summary: '첫 계정이나 초대받은 계정을 만들고 로그인해요.' })
  @ApiBody({ type: AccountFormDto })
  @ApiCreatedResponse({ type: SessionDto })
  async postAccount(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    return this.kept(
      await this.accountService.open(body, addressOf(request), isLocal(request)),
      request,
      response,
    );
  }

  @Put('account')
  @UseGuards(TeamGuard)
  @ApiOperation({ operationId: 'putAccount', summary: '내 이름과 이메일을 바꿔요.' })
  @ApiBody({ type: PersonFormDto })
  @ApiOkResponse({ type: SessionDto })
  putAccount(@Body() body: unknown): SessionResponse {
    return this.accountService.introduce(body, actor());
  }

  @Put('account/password')
  @UseGuards(TeamGuard)
  @ApiOperation({ operationId: 'putPassword', summary: '비밀번호를 바꾸고 다른 곳의 로그인을 모두 풀어요.' })
  @ApiBody({ type: PasswordFormDto })
  @ApiOkResponse({ type: SessionDto })
  async putPassword(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionResponse> {
    return this.kept(await this.accountService.changePassword(body, actor()), request, response);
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
  postAcceptance(@Body() body: unknown, @Req() request: Request): AcceptanceResponse {
    return this.accountService.accept(body, actor(), addressOf(request));
  }

  private kept({ token, session }: SignedIn, request: Request, response: Response): SessionResponse {
    const maxAge = SESSION_SECONDS * 1000;
    response.cookie(this.accountService.cookie, token, { ...cookie(request), maxAge });
    return session;
  }
}

/** 부르는 쪽이 적는 `X-Forwarded-For`는 꾸밀 수 있어서 보지 않아요. */
const addressOf = ({ socket }: Request): string => socket.remoteAddress ?? '';

/** 웹사이트가 시켜서 부를 때는 실리지 않는 쿠키예요. */
const cookie = ({ secure }: Request): CookieOptions => ({ httpOnly: true, sameSite: 'strict', secure });

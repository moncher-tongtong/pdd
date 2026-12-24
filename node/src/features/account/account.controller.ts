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
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { isLocal, OriginGuard, TeamGuard } from '../team/team.guard.js';
import { acting } from '../team/team.service.js';
import { tokenIn } from './account.middleware.js';
import { AccountService } from './account.service.js';
import { SESSION_SECONDS } from './constants/account.constant.js';
import {
  AccountDto,
  AccountFormDto,
  InviteDto,
  LoginFormDto,
  PasswordFormDto,
  SessionDto,
} from './dto/account.dto.js';
import type {
  AccountResponse,
  InviteResponse,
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
    return this.kept(await this.accountService.changePassword(body), request, response);
  }

  @Get('team/accounts')
  @UseGuards(TeamGuard)
  @ApiOperation({
    operationId: 'getAccounts',
    summary: '팀의 누가 계정을 만들었고 누구를 초대해 뒀는지 내놓아요.',
  })
  @ApiOkResponse({ type: [AccountDto] })
  getAccounts(): AccountResponse[] {
    return this.accountService.list();
  }

  @Post('team/members/:id/invite')
  @UseGuards(TeamGuard)
  @ApiOperation({ operationId: 'postInvite', summary: '팀에 더한 사람이 계정을 만들 초대 코드를 만들어요.' })
  @ApiCreatedResponse({ type: InviteDto })
  postInvite(@Param('id') id: string): InviteResponse {
    return this.accountService.invite(id);
  }

  private kept({ token, session }: SignedIn, request: Request, response: Response): SessionResponse {
    const maxAge = SESSION_SECONDS * 1000;
    response.cookie(this.accountService.cookie, token, { ...cookie(request), maxAge });
    return session;
  }
}

/** 부르는 쪽이 적는 `X-Forwarded-For`는 꾸밀 수 있어서 보지 않아요. */
const addressOf = ({ socket }: Request): string => socket.remoteAddress ?? '';

/** 화면의 스크립트가 읽지 못하고, 다른 웹사이트에서 부를 때는 실리지 않는 쿠키예요. */
const cookie = ({ secure }: Request): CookieOptions => ({ httpOnly: true, sameSite: 'strict', secure });

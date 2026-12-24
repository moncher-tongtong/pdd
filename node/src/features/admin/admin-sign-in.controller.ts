import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { Settings } from '../../settings.js';
import { cookieIn } from '../../utils/cookie.util.js';
import { SIGN_IN_SECONDS } from '../sign-in/constants/sign-in.constant.js';
import { SignInService } from '../sign-in/sign-in.service.js';
import { AdminSessionService } from './admin-session.service.js';
import { OPERATOR_COOKIE, OPERATOR_SECONDS, OPERATOR_SIGN_IN_COOKIE } from './constants/admin.constant.js';

/** 운영자의 브라우저를 GitHub에 보냈다가 운영자 화면으로 돌려보내요. */
@ApiExcludeController()
@Controller('sign-in/github')
export class AdminSignInController {
  /** GitHub에서 돌아올 때 실려야 해서 `strict`가 아니에요. */
  private readonly cookie: CookieOptions;

  constructor(
    private readonly signInService: SignInService,
    private readonly adminSessionService: AdminSessionService,
    private readonly settings: Settings,
  ) {
    const secure = settings.admin.url.startsWith('https:');
    this.cookie = { httpOnly: true, sameSite: 'lax', path: '/sign-in', secure };
  }

  @Get()
  getSignIn(@Res() response: Response): void {
    const { cookie, location } = this.signInService.begin(this.settings.admin.url, '');
    response.cookie(OPERATOR_SIGN_IN_COOKIE, cookie, { ...this.cookie, maxAge: SIGN_IN_SECONDS * 1000 });
    response.redirect(location);
  }

  @Get('callback')
  async getCallback(
    @Query() query: { code?: string; state?: string; error?: string },
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    response.clearCookie(OPERATOR_SIGN_IN_COOKIE, this.cookie);
    const cookie = cookieIn(request, OPERATOR_SIGN_IN_COOKIE);
    const finished = await this.signInService.finish(this.settings.admin.url, { ...query, cookie });
    // 취소했거나 GitHub이 답하지 않았으면 처음 화면에서 다시 로그인해요.
    if ('problem' in finished) return response.redirect('/');
    const token = this.adminSessionService.open({ id: finished.user.id, login: finished.user.login });
    if (!token) return response.redirect('/#/refused');
    response.cookie(OPERATOR_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: this.cookie.secure,
      maxAge: OPERATOR_SECONDS * 1000,
    });
    response.redirect('/');
  }
}

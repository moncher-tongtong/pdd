import { BadRequestException, Controller, Get, Query, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { Settings } from '../../settings.js';
import { cookieIn } from '../../utils/cookie.util.js';
import { SIGN_IN_SECONDS } from '../sign-in/constants/sign-in.constant.js';
import { SignInService } from '../sign-in/sign-in.service.js';
import { AccountService } from './account.service.js';
import { SIGN_IN_COOKIE } from './constants/account.constant.js';

/**
 * 앱이 연 브라우저를 GitHub에 보냈다가 앱으로 돌려보내요.
 *
 * 이 주소를 연 사람이 앱을 쓰는 사람인지 알 수 없어서 로그인을 바로 주지 않아요. 앱이 `challenge`를 만든 값을 보여야 줘요.
 */
@ApiExcludeController()
@Controller('sign-in/github')
export class AccountSignInController {
  /** GitHub에서 돌아올 때 실려야 해서 `strict`가 아니에요. */
  private readonly cookie: CookieOptions;

  constructor(
    private readonly signInService: SignInService,
    private readonly accountService: AccountService,
    private readonly settings: Settings,
  ) {
    const secure = settings.url.startsWith('https:');
    this.cookie = { httpOnly: true, sameSite: 'lax', path: '/sign-in', secure };
  }

  @Get()
  getSignIn(@Query('challenge') challenge: unknown, @Res() response: Response): void {
    if (typeof challenge !== 'string' || !/^[\w-]{43}$/.test(challenge))
      throw new BadRequestException('로그인은 앱에서 시작해요.');
    const { cookie, location } = this.signInService.begin(this.settings.url, challenge);
    response.cookie(SIGN_IN_COOKIE, cookie, { ...this.cookie, maxAge: SIGN_IN_SECONDS * 1000 });
    response.redirect(location);
  }

  @Get('callback')
  async getCallback(
    @Query() query: { code?: string; state?: string; error?: string },
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    response.clearCookie(SIGN_IN_COOKIE, this.cookie);
    const cookie = cookieIn(request, SIGN_IN_COOKIE);
    const finished = await this.signInService.finish(this.settings.url, { ...query, cookie });
    const answer =
      'problem' in finished ? finished : this.accountService.welcome(finished.user, finished.carry);
    const [[key, value]] = Object.entries(answer);
    response.redirect(`pdd://signed-in?${key}=${encodeURIComponent(value)}`);
  }
}

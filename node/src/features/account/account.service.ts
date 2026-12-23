import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { ScryptOptions } from 'node:crypto';
import { basename } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { OWNER } from '../team/constants/team.constant.js';
import { TeamService } from '../team/team.service.js';
import {
  ACCOUNT_SPECS,
  INVITE_SECONDS,
  PASSWORD_LENGTH,
  SESSION_SECONDS,
} from './constants/account.constant.js';
import type { AccountForm, Pass } from './entities/account.entity.js';
import { AccountRepository } from './interfaces/account-repository.interface.js';
import type { InviteResponse, SessionResponse, SignedIn } from './interfaces/account-response.interface.js';

const now = (): number => Date.now() / 1000;
const hashOf = (secret: string): string => createHash('sha256').update(secret).digest('hex');

/** 누가 서버를 쓰고 있는지 알아봐요. 첫 계정은 서버를 띄운 사람의 것이고, 나머지는 초대받아 만들어요. */
@Injectable()
export class AccountService {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly teamService: TeamService,
  ) {}

  /** 로그인한 사람이에요. 계정이 하나도 없으면 서버를 띄운 컴퓨터에서 연 사람을 그 사람으로 봐요. */
  memberOf(token: string | undefined, local: boolean): string | undefined {
    if (this.accountRepository.isEmpty()) return local ? OWNER : undefined;
    const session = token && this.accountRepository.session(hashOf(token));
    if (!session || session.expiresAt < now()) return undefined;
    return this.teamService.member(session.member)?.id;
  }

  session(member: string | undefined): SessionResponse {
    const project = basename(process.cwd());
    if (this.accountRepository.isEmpty()) return { state: 'new', project };
    const { name, email } = this.teamService.member(member) ?? {};
    return name ? { state: 'signed-in', project, name, email } : { state: 'signed-out', project };
  }

  /** 첫 계정이거나 초대받았을 때만 만들어요. 이미 계정이 있는 사람이 초대받으면 비밀번호를 새로 정해요. */
  async open(form: unknown, local: boolean): Promise<SignedIn> {
    const { name, email, password, invite } = shaped<AccountForm>(form, 'account');
    if (!/^\S+@\S+$/.test(email)) throw new BadRequestException('이메일 주소를 적어야 해요.');
    assertLong(password);
    const member = this.invited(invite, local);
    const hashed = await hashedPassword(password);
    this.teamService.introduce(member, { name, email });
    this.accountRepository.setPassword(member, hashed);
    return this.signedIn(member);
  }

  async login(form: unknown): Promise<SignedIn> {
    const { email, password } = shaped<Pick<AccountForm, 'email' | 'password'>>(form, 'login');
    const member = this.teamService.memberWith(email)?.id;
    const kept = member && this.accountRepository.password(member);
    if (!kept || !(await isSame(password, kept)))
      throw new UnauthorizedException('이메일이나 비밀번호가 맞지 않아요.');
    return this.signedIn(member);
  }

  logout(token: string | undefined): void {
    if (token) this.accountRepository.removeSession(hashOf(token));
  }

  /** 비밀번호를 바꾸면 다른 곳의 로그인은 모두 풀려요. */
  async changePassword(form: unknown): Promise<SignedIn> {
    const { current, next } = shaped<{ current: string; next: string }>(form, 'password');
    const { me } = this.teamService.find();
    const kept = this.accountRepository.password(me);
    if (!kept) throw new ConflictException('계정을 만든 뒤에 바꿀 수 있어요.');
    if (!(await isSame(current, kept))) throw new BadRequestException('지금 비밀번호가 맞지 않아요.');
    assertLong(next);
    this.accountRepository.setPassword(me, await hashedPassword(next));
    return this.signedIn(me);
  }

  /** 팀에 더한 사람이 자기 계정을 만들 코드예요. 다시 만들면 앞의 것은 쓸 수 없어요. */
  invite(member: string): InviteResponse {
    this.teamService.assertOwner();
    this.teamService.existing(member);
    const code = randomBytes(9).toString('base64url');
    const expiresAt = now() + INVITE_SECONDS;
    this.accountRepository.replaceInvite({ hash: hashOf(code), member, expiresAt });
    return { code, expiresAt };
  }

  private invited(code: string | undefined, local: boolean): string {
    if (!code) {
      if (this.accountRepository.isEmpty() && local) return OWNER;
      throw new ForbiddenException('초대 코드가 있어야 계정을 만들 수 있어요.');
    }
    const invite = this.accountRepository.invite(hashOf(code));
    if (!invite || invite.expiresAt < now() || !this.teamService.member(invite.member))
      throw new ForbiddenException('쓸 수 없는 초대 코드예요. 새로 받아요.');
    return invite.member;
  }

  private signedIn(member: string): SignedIn {
    const token = randomBytes(32).toString('base64url');
    const session: Pass = { hash: hashOf(token), member, expiresAt: now() + SESSION_SECONDS };
    this.accountRepository.addSession(session);
    return { token, session: this.session(member) };
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  // 비밀번호의 앞뒤 빈칸도 비밀번호라서 다듬지 않아요.
  const secrets = Object.entries(form ?? {}).filter(([key]) => ['password', 'current', 'next'].includes(key));
  const filled = { ...(tidied(form) as object), ...Object.fromEntries(secrets) };
  const errors = shapeErrors(filled, ACCOUNT_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

function assertLong(password: string): void {
  if (password.length < PASSWORD_LENGTH)
    throw new BadRequestException(`비밀번호는 ${PASSWORD_LENGTH}자 이상으로 정해요.`);
}

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 };

const derived = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key)));
  });

async function hashedPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await derived(password, salt)).toString('base64url')}`;
}

async function isSame(password: string, kept: string): Promise<boolean> {
  const [salt, key] = kept.split('.').map((part) => Buffer.from(part, 'base64url'));
  return timingSafeEqual(await derived(password, salt), key);
}

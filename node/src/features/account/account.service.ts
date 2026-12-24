import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { ScryptOptions } from 'node:crypto';
import { basename } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { Place } from '../../place.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { OWNER } from '../team/constants/team.constant.js';
import { TeamService } from '../team/team.service.js';
import {
  ACCOUNT_SPECS,
  ADDRESS_MISSES,
  FORGOTTEN_SECONDS,
  INVITE_SECONDS,
  LOCKED_SECONDS,
  MISSES,
  PASSWORD_LENGTH,
  SESSION_SECONDS,
} from './constants/account.constant.js';
import type { AccountForm, Pass } from './entities/account.entity.js';
import { AccountRepository } from './interfaces/account-repository.interface.js';
import type {
  AccountResponse,
  InviteResponse,
  SessionResponse,
  SignedIn,
} from './interfaces/account-response.interface.js';

const now = (): number => Date.now() / 1000;
const hashOf = (secret: string): string => createHash('sha256').update(secret).digest('hex');

/** 누가 서버를 쓰고 있는지 알아봐요. 첫 계정은 서버를 띄운 사람의 것이고, 나머지는 초대받아 만들어요. */
@Injectable()
export class AccountService {
  /** 쿠키는 포트를 가리지 않아서, 한 컴퓨터에 뜬 여러 서버의 로그인이 섞이지 않게 앱 저장소마다 이름을 달리해요. */
  readonly cookie: string;

  /** 이메일과 부른 컴퓨터의 주소마다 이어서 틀린 횟수와, 마지막으로 넣어 본 때예요. 오래된 것이 앞에 있어요. */
  private readonly misses = new Map<string, { count: number; at: number }>();

  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly teamService: TeamService,
    private readonly place: Place,
  ) {
    this.cookie = `pdd_${hashOf(place.folder).slice(0, 8)}`;
  }

  /** 로그인한 사람이에요. 계정이 하나도 없으면 서버를 띄운 컴퓨터에서 연 사람을 그 사람으로 봐요. */
  memberOf(token: string | undefined, local: boolean): string | undefined {
    if (this.accountRepository.isEmpty()) return local ? OWNER : undefined;
    const session = token && this.accountRepository.session(hashOf(token));
    if (!session || session.expiresAt < now()) return undefined;
    return this.teamService.member(session.member)?.id;
  }

  /** 첫 계정은 서버를 띄운 컴퓨터에서만 만들어서, 밖에서 연 사람에게는 만들라고 하지 않아요. */
  session(member: string | undefined): SessionResponse {
    const project = basename(this.place.folder);
    if (member && this.accountRepository.isEmpty()) return { state: 'new', project };
    const { name, email } = this.teamService.member(member) ?? {};
    return name ? { state: 'signed-in', project, member, name, email } : { state: 'signed-out', project };
  }

  /** 첫 계정이거나 초대받았을 때만 만들어요. 이미 계정이 있는 사람이 초대받으면 비밀번호를 새로 정해요. */
  async open(form: unknown, address: string, local: boolean): Promise<SignedIn> {
    const { name, email, password, invite } = shaped<AccountForm>(form, 'account');
    if (!/^\S+@\S+$/.test(email)) throw new BadRequestException('이메일 주소를 적어야 해요.');
    assertLong(password);
    if (invite) this.countTry(address, ADDRESS_MISSES);
    this.invited(invite, local);
    this.misses.delete(address);
    const hashed = await hashedPassword(password);
    // 해시하는 사이에 같은 코드로 먼저 만든 사람이 있을 수 있어서 다시 봐요.
    const member = this.invited(invite, local);
    this.teamService.introduce(member, { name, email });
    this.accountRepository.setPassword(member, hashed);
    return this.signedIn(member);
  }

  async login(form: unknown, address: string): Promise<SignedIn> {
    const { email, password } = shaped<Pick<AccountForm, 'email' | 'password'>>(form, 'login');
    const key = email.toLowerCase();
    this.countTry(address, ADDRESS_MISSES);
    this.countTry(key, MISSES);
    const member = this.teamService.memberWith(email)?.id;
    // 없는 이메일도 똑같이 걸려야 어느 이메일이 있는지 알 수 없어요.
    const same = await isSame(password, (member && this.accountRepository.password(member)) ?? NOBODY);
    if (!member || !same) throw new UnauthorizedException('이메일이나 비밀번호가 맞지 않아요.');
    this.misses.delete(address);
    this.misses.delete(key);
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
    this.countTry(me, MISSES);
    if (!(await isSame(current, kept))) throw new BadRequestException('지금 비밀번호가 맞지 않아요.');
    this.misses.delete(me);
    assertLong(next);
    this.accountRepository.setPassword(me, await hashedPassword(next));
    return this.signedIn(me);
  }

  list(): AccountResponse[] {
    return this.teamService.find().members.map(({ id }) => {
      const invite = this.accountRepository.inviteFor(id);
      return {
        member: id,
        opened: this.accountRepository.password(id) !== undefined,
        invitedUntil: invite && invite.expiresAt > now() ? invite.expiresAt : undefined,
      };
    });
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

  /** 비밀번호나 초대 코드가 맞는지 보기 전에 불러요. 보고 나서 세면 한꺼번에 보낸 것이 모두 첫 번째가 돼요. */
  private countTry(key: string, limit: number): void {
    const time = now();
    const { count, at } = this.misses.get(key) ?? { count: 0, at: 0 };
    if (count >= limit && at + LOCKED_SECONDS > time)
      throw new HttpException('여러 번 틀렸어요. 1분 뒤에 다시 해요.', 429);
    this.misses.delete(key);
    this.misses.set(key, { count: count + 1, at: time });
    for (const [old, { at }] of this.misses) {
      if (at + FORGOTTEN_SECONDS > time) break;
      this.misses.delete(old);
    }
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

/** 계정이 없는 사람의 비밀번호 자리에 놓아요. 어떤 비밀번호와도 같지 않아요. */
const NOBODY = `${Buffer.alloc(16).toString('base64url')}.${Buffer.alloc(32).toString('base64url')}`;

async function isSame(password: string, kept: string): Promise<boolean> {
  const [salt, key] = kept.split('.').map((part) => Buffer.from(part, 'base64url'));
  return timingSafeEqual(await derived(password, salt), key);
}

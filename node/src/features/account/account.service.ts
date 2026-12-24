import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { ScryptOptions } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { Root } from '../../place.js';
import { isLocal } from '../../utils/loopback.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { DirectoryRepository } from '../directory/interfaces/directory-repository.interface.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import {
  ACCOUNT_SPECS,
  ADDRESS_MISSES,
  FORGOTTEN_SECONDS,
  INVITE_SECONDS,
  LOCKED_SECONDS,
  MISSES,
  OWNER,
  PASSWORD_LENGTH,
  SESSION_SECONDS,
} from './constants/account.constant.js';
import type { AccountForm, Pass, Person } from './entities/account.entity.js';
import { AccountRepository } from './interfaces/account-repository.interface.js';
import type {
  AcceptanceResponse,
  AccountResponse,
  InviteResponse,
  SessionResponse,
  SignedIn,
} from './interfaces/account-response.interface.js';

const now = (): number => Date.now() / 1000;
const hashOf = (secret: string): string => createHash('sha256').update(secret).digest('hex');

/** 지금 처리하는 요청을 부른 사람과, 그 사람이 이 프로젝트의 것을 볼 수 없는 까닭이에요. */
export const acting = new AsyncLocalStorage<{ member?: string; refused?: HttpException }>();

/** 지금 하는 일을 시킨 사람이에요. 서버가 스스로 하는 일과 로그인하지 않은 요청에는 없어서 던져요. */
export function actor(): string {
  const member = acting.getStore()?.member;
  if (!member) throw new UnauthorizedException('로그인해야 해요.');
  return member;
}

/** 요청 없이 하는 일을 서버를 띄운 사람이 시킨 것으로 해요. */
export const asOwner = <Result>(work: () => Result): Result => acting.run({ member: OWNER }, work);

/** 누가 서버를 쓰고 있는지 알아봐요. 첫 계정은 서버를 띄운 사람의 것이고, 나머지는 초대받아 만들어요. */
@Injectable()
export class AccountService {
  /** 쿠키는 포트를 가리지 않아서, 한 컴퓨터에 뜬 여러 서버의 로그인이 섞이지 않게 데이터를 두는 폴더마다 이름을 달리해요. */
  readonly cookie: string;

  /** 이메일과 부른 컴퓨터의 주소마다 이어서 틀린 횟수와, 마지막으로 넣어 본 때예요. 오래된 것이 앞에 있어요. */
  private readonly misses = new Map<string, { count: number; at: number }>();

  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly root: Root,
  ) {
    this.cookie = `pdd_${hashOf(root.path).slice(0, 8)}`;
  }

  callerOf(request: Request): string | undefined {
    return this.personOf(tokenIn(request, this.cookie), isLocal(request));
  }

  /** 로그인한 사람이에요. 서버를 띄운 사람이 계정을 만들기 전에는 그 컴퓨터에서 연 사람을 그 사람으로 봐요. */
  personOf(token: string | undefined, local: boolean): string | undefined {
    const session = token && this.accountRepository.session(hashOf(token));
    if (session && session.expiresAt >= now()) return session.person;
    return local && this.isNew() ? OWNER : undefined;
  }

  session(person: string | undefined): SessionResponse {
    const server = this.root.computer;
    if (person === OWNER && this.isNew()) return { state: 'new', server };
    const { name, email } = (person && this.accountRepository.person(person)) || {};
    return name
      ? { state: 'signed-in', server, member: person, name, email }
      : { state: 'signed-out', server };
  }

  /**
   * 첫 계정이거나 초대받았을 때만 만들어요. 첫 계정은 서버를 띄운 컴퓨터에서만 만들어요.
   *
   * 이미 계정이 있는 이메일이면 로그인한 것으로 보고 초대받은 자리를 그 계정에 줘요.
   */
  async open(form: unknown, address: string, local: boolean): Promise<SignedIn> {
    const { name, email, password, invite } = shaped<AccountForm>(form, 'account');
    assertEmail(email);
    assertLong(password);
    if (invite) this.countTry(address, ADDRESS_MISSES);
    const seat = this.invited(invite, local);
    this.misses.delete(address);
    const known = this.accountRepository.personWith(email)?.id;
    if (known && known !== seat && invite) {
      const signedIn = await this.login({ email, password }, address);
      this.accept({ code: invite }, known, address);
      return signedIn;
    }
    const hashed = await hashedPassword(password);
    // 해시하는 사이에 같은 코드로 먼저 만든 사람이 있을 수 있어서 다시 봐요.
    const person = this.invited(invite, local);
    // 비밀번호를 다시 정하는 사람의 이름과 이메일은 로그인한 뒤에 본인이 바꿔요.
    if (!this.isOpened(person)) this.keep({ id: person, name, email });
    this.accountRepository.setPassword(person, hashed);
    return this.signedIn(person);
  }

  async login(form: unknown, address: string): Promise<SignedIn> {
    const { email, password } = shaped<Pick<AccountForm, 'email' | 'password'>>(form, 'login');
    const key = email.toLowerCase();
    this.countTry(address, ADDRESS_MISSES);
    this.countTry(key, MISSES);
    const person = this.accountRepository.personWith(email)?.id;
    // 없는 이메일도 똑같이 걸려야 어느 이메일이 있는지 알 수 없어요.
    const same = await isSame(password, (person && this.accountRepository.password(person)) ?? NOBODY);
    if (!person || !same) throw new UnauthorizedException('이메일이나 비밀번호가 맞지 않아요.');
    this.misses.delete(address);
    this.misses.delete(key);
    return this.signedIn(person);
  }

  logout(token: string | undefined): void {
    if (token) this.accountRepository.removeSession(hashOf(token));
  }

  /** 초대받은 자리를 로그인한 사람에게 줘요. */
  accept(form: unknown, person: string, address: string): AcceptanceResponse {
    const { code } = shaped<{ code: string }>(form, 'code');
    this.countTry(address, ADDRESS_MISSES);
    const seat = this.invited(code, false);
    if (this.isOpened(seat))
      throw new ConflictException('비밀번호를 다시 정하는 코드예요. 로그아웃한 뒤에 써요.');
    this.misses.delete(address);
    const project = this.directoryRepository
      .projects()
      .find(({ id }) => this.teamRepository.latest(id).members.some((member) => member.id === seat))?.id;
    this.directoryRepository.handOver(seat, person);
    return { project };
  }

  introduce(form: unknown, person: string): SessionResponse {
    const { name, email } = shaped<Pick<AccountForm, 'name' | 'email'>>(form, 'person');
    assertEmail(email);
    if (!this.isOpened(person)) throw new ConflictException('계정을 만든 뒤에 바꿀 수 있어요.');
    this.keep({ id: person, name, email });
    return this.session(person);
  }

  /** 비밀번호를 바꾸면 다른 곳의 로그인은 모두 풀려요. */
  async changePassword(form: unknown, person: string): Promise<SignedIn> {
    const { current, next } = shaped<{ current: string; next: string }>(form, 'password');
    const kept = this.accountRepository.password(person);
    if (!kept) throw new ConflictException('계정을 만든 뒤에 바꿀 수 있어요.');
    this.countTry(person, MISSES);
    if (!(await isSame(current, kept))) throw new BadRequestException('지금 비밀번호가 맞지 않아요.');
    this.misses.delete(person);
    assertLong(next);
    this.accountRepository.setPassword(person, await hashedPassword(next));
    return this.signedIn(person);
  }

  person(id: string): Person {
    return this.accountRepository.person(id)!;
  }

  find(person: string, reader: string): AccountResponse {
    const invite = this.accountRepository.inviteFor(person);
    return {
      opened: this.isOpened(person),
      invitedUntil: invite && invite.expiresAt > now() ? invite.expiresAt : undefined,
      blocked: this.uninvitable(person, reader),
    };
  }

  /** 자기 계정을 만들거나 비밀번호를 다시 정할 코드예요. 다시 만들면 앞의 것은 쓸 수 없어요. */
  invite(person: string, inviter: string): InviteResponse {
    const blocked = this.uninvitable(person, inviter);
    if (blocked) throw new ForbiddenException(blocked);
    const code = randomBytes(9).toString('base64url');
    const expiresAt = now() + INVITE_SECONDS;
    this.accountRepository.replaceInvite({ hash: hashOf(code), person, expiresAt });
    return { code, expiresAt };
  }

  /** 코드를 쓴 사람은 그 자리의 주인이 들어간 곳에 모두 들어가요. 그래서 그 모든 곳의 관리자만 만들어 줘요. */
  private uninvitable(person: string, inviter: string): string | undefined {
    if (inviter === OWNER) return undefined;
    if (this.isOpened(person)) return '비밀번호는 서버를 띄운 사람만 다시 정하게 해 줄 수 있어요.';
    if (person === OWNER) return '서버를 띄운 컴퓨터에서 계정을 만들어서 초대 코드가 필요 없어요.';
    const isIn = (members: { id: string }[]): boolean => members.some(({ id }) => id === person);
    const isManaged = (members: { id: string; manages: boolean }[]): boolean =>
      members.some(({ id, manages }) => id === inviter && manages);
    const workspaces = this.directoryRepository.workspaces();
    const managed = workspaces.filter(({ members }) => isManaged(members)).map(({ id }) => id);
    const elsewhere =
      workspaces.some(({ id, members }) => isIn(members) && !managed.includes(id)) ||
      this.directoryRepository.projects().some(({ id, workspace }) => {
        const { members } = this.teamRepository.latest(id);
        return isIn(members) && !isManaged(members) && !managed.includes(workspace);
      });
    return elsewhere ? '이 사람이 들어간 모든 곳의 관리자만 초대 코드를 만들 수 있어요.' : undefined;
  }

  private isNew(): boolean {
    return !this.isOpened(OWNER);
  }

  private isOpened(person: string): boolean {
    return this.accountRepository.password(person) !== undefined;
  }

  private keep(person: Required<Person>): void {
    const known = this.accountRepository.personWith(person.email)?.id;
    if (known && known !== person.id) throw new ConflictException('이메일이 같은 사람이 있어요.');
    this.accountRepository.introduce(person);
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
      if (this.isNew() && local) return OWNER;
      throw new ForbiddenException('초대 코드가 있어야 계정을 만들 수 있어요.');
    }
    const invite = this.accountRepository.invite(hashOf(code));
    if (!invite || invite.expiresAt < now() || !this.directoryRepository.isSeated(invite.person))
      throw new ForbiddenException('쓸 수 없는 초대 코드예요. 새로 받아요.');
    return invite.person;
  }

  private signedIn(person: string): SignedIn {
    const token = randomBytes(32).toString('base64url');
    const session: Pass = { hash: hashOf(token), person, expiresAt: now() + SESSION_SECONDS };
    this.accountRepository.addSession(session);
    return { token, session: this.session(person) };
  }
}

export const tokenIn = ({ headers }: Request, cookie: string): string | undefined =>
  headers.cookie
    ?.split('; ')
    .find((pair) => pair.startsWith(`${cookie}=`))
    ?.slice(cookie.length + 1);

function shaped<Form>(form: unknown, name: string): Form {
  // 비밀번호의 앞뒤 빈칸도 비밀번호라서 다듬지 않아요.
  const secrets = Object.entries(form ?? {}).filter(([key]) => ['password', 'current', 'next'].includes(key));
  const filled = { ...(tidied(form) as object), ...Object.fromEntries(secrets) };
  const errors = shapeErrors(filled, ACCOUNT_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

function assertEmail(email: string): void {
  if (!/^\S+@\S+$/.test(email)) throw new BadRequestException('이메일 주소를 적어야 해요.');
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

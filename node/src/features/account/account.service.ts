import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { cookieIn } from '../../utils/cookie.util.js';
import { newId } from '../../utils/id.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { DirectoryRepository } from '../directory/interfaces/directory-repository.interface.js';
import type { GitHubUser } from '../sign-in/interfaces/github.interface.js';
import { challengeOf, secret } from '../sign-in/sign-in.service.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import {
  ACCOUNT_SPECS,
  CODE_SECONDS,
  INVITE_SECONDS,
  SEEN_SECONDS,
  SESSION_COOKIE,
  SESSION_SECONDS,
} from './constants/account.constant.js';
import type { InvitePass, Pass, Person } from './entities/account.entity.js';
import { AccountRepository } from './interfaces/account-repository.interface.js';
import type {
  AcceptanceResponse,
  AccountResponse,
  InviteResponse,
  SessionResponse,
  SignedIn,
} from './interfaces/account-response.interface.js';

/** 까닭은 운영자끼리만 봐요. */
const SUSPENDED = '이용이 정지된 계정이에요. 서비스 운영자에게 문의해 주세요.';

const now = (): number => Date.now() / 1000;
/** 열쇠와 코드는 원문을 남기지 않고 이것만 둬요. */
export const hashOf = (value: string): string => createHash('sha256').update(value).digest('hex');

/** 지금 처리하는 요청을 부른 사람이에요. */
export const acting = new AsyncLocalStorage<{ member?: string }>();

/** 지금 하는 일을 시킨 사람이에요. 서버가 스스로 하는 일과 로그인하지 않은 요청에는 없어서 던져요. */
export function actor(): string {
  const member = acting.getStore()?.member;
  if (!member) throw new UnauthorizedException('로그인해야 해요.');
  return member;
}

/** 누가 서버를 쓰고 있는지 알아봐요. 누구인지는 GitHub이 확인해 주고, 어디에 들어갈지는 초대로 정해요. */
@Injectable()
export class AccountService {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
  ) {}

  callerOf(request: Request): string | undefined {
    return this.sessionOf(request)?.person;
  }

  /** 부른 사람의 살아 있는 로그인이에요. */
  sessionOf(request: Request): Pass | undefined {
    const token = cookieIn(request, SESSION_COOKIE);
    const session = token ? this.accountRepository.session(hashOf(token)) : undefined;
    if (!session || session.expiresAt < now()) return undefined;
    if (now() - (session.seenAt ?? 0) >= SEEN_SECONDS) this.accountRepository.see(session.person);
    return session;
  }

  session(person: string | undefined): SessionResponse {
    // 로그인한 사람만 여기에 와서 GitHub의 이름이 늘 있어요.
    return { me: person ? (this.accountRepository.person(person) as Required<Person>) : undefined };
  }

  /** GitHub이 확인한 사람을 찾거나 더하고, 로그인을 시작한 앱만 로그인으로 바꿀 코드를 만들어요. */
  welcome({ id, login, name }: GitHubUser, challenge: string): { code: string } | { problem: string } {
    const known = this.accountRepository.personWith(id);
    if (known && this.accountRepository.isSuspended(known.id)) return { problem: SUSPENDED };
    const person = known?.id ?? newId();
    // 이름은 본인이 앱에서 바꿀 수 있어서 처음에만 GitHub의 것을 써요.
    this.accountRepository.keep({ id: person, name: known?.name ?? name ?? login, login }, id);
    const code = secret();
    const expiresAt = now() + CODE_SECONDS;
    this.accountRepository.addSignIn({ hash: hashOf(code), person, challenge, expiresAt });
    return { code };
  }

  /** 앱이 GitHub에서 돌아올 때 받은 코드를 로그인으로 바꿔요. */
  signIn(form: unknown): SignedIn {
    const { code, verifier } = shaped<{ code: string; verifier: string }>(form, 'signIn');
    const signIn = this.accountRepository.takeSignIn(hashOf(code));
    if (!signIn || signIn.expiresAt < now() || signIn.challenge !== challengeOf(verifier))
      throw new ForbiddenException('로그인을 마치지 못했어요. 처음부터 다시 로그인해 주세요.');
    const { person } = signIn;
    const token = secret();
    this.accountRepository.addSession({ hash: hashOf(token), person, expiresAt: now() + SESSION_SECONDS });
    return { token, session: this.session(person) };
  }

  logout(token: string): void {
    this.accountRepository.removeSession(hashOf(token));
  }

  /** 초대받은 자리를 로그인한 사람에게 줘요. */
  accept(form: unknown, person: string): AcceptanceResponse {
    const { code } = shaped<{ code: string }>(form, 'code');
    const invite = this.accountRepository.invite(hashOf(code));
    if (!invite || !this.isAcceptable(invite))
      throw new ForbiddenException('쓸 수 없는 초대 코드예요. 새 초대 코드를 받아 주세요.');
    const projects = this.directoryRepository.projectsOf(invite.person);
    const project = projects.find(({ archivedAt }) => !archivedAt) ?? projects.at(0);
    this.directoryRepository.handOver(invite.person, person);
    return { project: project?.id };
  }

  introduce(form: unknown, person: string): SessionResponse {
    const { name } = shaped<{ name: string }>(form, 'person');
    this.accountRepository.rename(person, name);
    return this.session(person);
  }

  person(id: string): Person {
    return this.accountRepository.person(id)!;
  }

  find(person: string, reader: string): AccountResponse {
    const invite = this.accountRepository.inviteFor(person);
    return {
      opened: this.isOpened(person),
      invitedUntil: invite && this.isAcceptable(invite) ? invite.expiresAt : undefined,
      blocked: this.uninvitable(person, reader),
      suspended: this.accountRepository.isSuspended(person) || undefined,
    };
  }

  /** 로그인한 사람이 이 자리에 들어올 때 적을 코드예요. 다시 만들면 앞의 것은 쓸 수 없어요. */
  invite(person: string, inviter: string): InviteResponse {
    const blocked = this.uninvitable(person, inviter);
    if (blocked) throw new ForbiddenException(blocked);
    const code = randomBytes(9).toString('base64url');
    const expiresAt = now() + INVITE_SECONDS;
    this.accountRepository.replaceInvite({ hash: hashOf(code), person, inviter, expiresAt });
    return { code, expiresAt };
  }

  /** 코드를 만든 뒤에 그 자리가 높아지거나 만든 사람이 물러나거나 조직이 멈출 수 있어서, 받을 때 다시 봐요. */
  private isAcceptable({ person, inviter, expiresAt }: InvitePass): boolean {
    return (
      expiresAt >= now() &&
      this.directoryRepository.isSeated(person) &&
      !this.directoryRepository
        .organizationsOf(person)
        .some(({ id }) => this.directoryRepository.isSuspended(id)) &&
      this.uninvitable(person, inviter) === undefined
    );
  }

  /** 코드를 쓴 사람은 그 자리의 주인이 들어간 곳에 모두 들어가요. 그래서 그 모든 곳의 관리자만 만들어 줘요. */
  private uninvitable(person: string, inviter: string): string | undefined {
    if (this.isOpened(person)) return '이미 로그인한 사람이라 초대 코드가 필요 없어요.';
    const isManaged = ({ members }: { members: { id: string; manages: boolean }[] }): boolean =>
      members.some(({ id, manages }) => id === inviter && manages);
    const isEverywhereManaged =
      this.directoryRepository.organizationsOf(person).every(({ managers, chiefs }) => {
        const isLeading = managers.includes(person) || chiefs.some((chief) => chief.person === person);
        return !isLeading || managers.includes(inviter);
      }) &&
      this.directoryRepository.workspacesOf(person).every(isManaged) &&
      this.directoryRepository
        .projectsOf(person)
        .every(
          ({ id }) =>
            isManaged(this.teamRepository.latest(id)) || isManaged(this.directoryRepository.workspaceOf(id)),
        );
    return isEverywhereManaged
      ? undefined
      : '이 사람이 있는 워크스페이스와 프로젝트를 모두 관리하는 사람만 초대 코드를 만들 수 있어요. 이 사람이 조직의 관리자나 CEO, CTO, CFO면 조직의 관리자여야 해요.';
  }

  private isOpened(person: string): boolean {
    return this.accountRepository.person(person)?.login !== undefined;
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  const filled = tidied(form);
  const errors = shapeErrors(filled, ACCOUNT_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

import type { InvitePass, Pass, Person, SessionPass, SignInPass } from '../entities/account.entity.js';

/** 이 서버를 쓰는 사람과, 그 사람이 로그인한 곳과 초대를 둬요. */
export abstract class AccountRepository {
  abstract person(id: string): Person | undefined;
  /** GitHub에서 쓰는 이름은 바뀔 수 있어서 GitHub의 id로 찾아요. */
  abstract personWith(gitHubId: number): Person | undefined;
  /** 아직 로그인한 적이 없는 사람을 더해요. */
  abstract add(person: Person): void;
  /** 로그인한 사람을 지금 것으로 적어요. 없으면 더하고, 로그인한 적이 없는 사람이면 이 GitHub 계정의 자리로 해요. */
  abstract keep(person: Required<Person>, gitHubId: number): void;
  abstract rename(person: string, name: string): void;
  /** 지금 쓰고 있다고 적어요. 다른 사람이 보는 것은 바뀌지 않아서 알리지 않아요. */
  abstract see(person: string): void;
  /** 운영자가 멈춘 사람인지예요. */
  abstract isSuspended(person: string): boolean;
  abstract addSignIn(signIn: SignInPass): void;
  /** 한 번만 쓰게, 찾은 것은 지워요. */
  abstract takeSignIn(hash: string): SignInPass | undefined;
  abstract addSession(session: Pass): void;
  abstract session(hash: string): SessionPass | undefined;
  abstract removeSession(hash: string): void;
  /** 앞서 준 초대는 쓸 수 없게 돼요. */
  abstract replaceInvite(invite: InvitePass): void;
  abstract invite(hash: string): InvitePass | undefined;
  abstract inviteFor(person: string): InvitePass | undefined;
  abstract removeInvite(person: string): void;
}

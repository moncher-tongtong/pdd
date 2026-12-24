import type { Pass, Person } from '../entities/account.entity.js';

/** 이 서버를 쓰는 사람과 그 사람의 비밀번호, 로그인한 곳과 초대를 둬요. */
export abstract class AccountRepository {
  abstract person(id: string): Person | undefined;
  abstract personWith(email: string): Person | undefined;
  abstract add(person: Person): void;
  /** 이름과 이메일을 바꿔요. */
  abstract introduce(person: Required<Person>): void;
  abstract password(person: string): string | undefined;
  /** 비밀번호를 새로 정하고, 그 사람의 로그인과 초대를 모두 거둬요. */
  abstract setPassword(person: string, password: string): void;
  abstract addSession(session: Pass): void;
  abstract session(hash: string): Pass | undefined;
  abstract removeSession(hash: string): void;
  /** 앞서 준 초대는 쓸 수 없게 돼요. */
  abstract replaceInvite(invite: Pass): void;
  abstract invite(hash: string): Pass | undefined;
  abstract inviteFor(person: string): Pass | undefined;
  abstract removeInvite(person: string): void;
}

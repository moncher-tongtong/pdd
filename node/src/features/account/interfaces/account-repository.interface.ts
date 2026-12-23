import type { Pass } from '../entities/account.entity.js';

/** 사람마다 하나인 비밀번호와, 로그인한 곳과 초대를 둬요. 누구인지는 팀에 있어요. */
export abstract class AccountRepository {
  abstract isEmpty(): boolean;
  abstract password(member: string): string | undefined;
  /** 비밀번호를 새로 정하고, 그 사람의 로그인과 초대를 모두 거둬요. */
  abstract setPassword(member: string, password: string): void;
  abstract addSession(session: Pass): void;
  abstract session(hash: string): Pass | undefined;
  abstract removeSession(hash: string): void;
  /** 앞서 준 초대는 쓸 수 없게 돼요. */
  abstract replaceInvite(invite: Pass): void;
  abstract invite(hash: string): Pass | undefined;
  abstract inviteFor(member: string): Pass | undefined;
}

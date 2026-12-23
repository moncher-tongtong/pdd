import type { Pass } from '../../features/account/entities/account.entity.js';
import { AccountRepository } from '../../features/account/interfaces/account-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteAccountRepository extends AccountRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  isEmpty(): boolean {
    return !this.database.all('SELECT 1 FROM account LIMIT 1').length;
  }

  password(member: string): string | undefined {
    const [row] = this.database.all('SELECT password FROM account WHERE member = ?', member);
    return row?.password as string | undefined;
  }

  setPassword(member: string, password: string): void {
    this.database.atomically(() => {
      this.database.run(
        `INSERT INTO account (member, password, created_at) VALUES (?, ?, ?)
           ON CONFLICT (member) DO UPDATE SET password = excluded.password`,
        member,
        password,
        Date.now() / 1000,
      );
      this.database.run('DELETE FROM session WHERE member = ?', member);
      this.database.run('DELETE FROM invite WHERE member = ?', member);
    });
  }

  addSession({ hash, member, expiresAt }: Pass): void {
    this.database.run('DELETE FROM session WHERE expires_at < ?', Date.now() / 1000);
    this.database.run(
      'INSERT INTO session (hash, member, expires_at) VALUES (?, ?, ?)',
      hash,
      member,
      expiresAt,
    );
  }

  session(hash: string): Pass | undefined {
    return passIn(this.database.all('SELECT * FROM session WHERE hash = ?', hash));
  }

  removeSession(hash: string): void {
    this.database.run('DELETE FROM session WHERE hash = ?', hash);
  }

  replaceInvite({ hash, member, expiresAt }: Pass): void {
    this.database.run(
      'INSERT OR REPLACE INTO invite (member, hash, expires_at) VALUES (?, ?, ?)',
      member,
      hash,
      expiresAt,
    );
  }

  invite(hash: string): Pass | undefined {
    return passIn(this.database.all('SELECT * FROM invite WHERE hash = ?', hash));
  }

  inviteFor(member: string): Pass | undefined {
    return passIn(this.database.all('SELECT * FROM invite WHERE member = ?', member));
  }
}

function passIn([row]: ReturnType<SqliteDatabase['all']>): Pass | undefined {
  return (
    row && {
      hash: row.hash as string,
      member: row.member as string,
      expiresAt: row.expires_at as number,
    }
  );
}

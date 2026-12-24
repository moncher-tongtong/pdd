import type {
  InvitePass,
  Pass,
  Person,
  SessionPass,
  SignInPass,
} from '../../features/account/entities/account.entity.js';
import { AccountRepository } from '../../features/account/interfaces/account-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

type Rows = ReturnType<SharedDatabase['all']>;

export class SqliteAccountRepository extends AccountRepository {
  constructor(private readonly database: SharedDatabase) {
    super();
  }

  person(id: string): Person | undefined {
    return personIn(this.database.all('SELECT id, name, login FROM person WHERE id = ?', id));
  }

  personWith(gitHubId: number): Person | undefined {
    return personIn(this.database.all('SELECT id, name, login FROM person WHERE github_id = ?', gitHubId));
  }

  add({ id, name }: Person): void {
    this.database.run(
      'INSERT INTO person (id, created_at, name) VALUES (?, ?, ?)',
      id,
      Date.now() / 1000,
      name,
    );
  }

  keep({ id, name, login }: Required<Person>, gitHubId: number): void {
    this.database.run(
      `INSERT INTO person (id, created_at, github_id, login, name) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE
         SET github_id = excluded.github_id, login = excluded.login, name = excluded.name`,
      id,
      Date.now() / 1000,
      gitHubId,
      login,
      name,
    );
    this.database.tellOrganizationsOf(id);
  }

  rename(person: string, name: string): void {
    this.database.run('UPDATE person SET name = ? WHERE id = ?', name, person);
    this.database.tellOrganizationsOf(person);
  }

  see(person: string): void {
    this.database.run('UPDATE person SET seen_at = ? WHERE id = ?', Date.now() / 1000, person);
  }

  isSuspended(person: string): boolean {
    const sql = 'SELECT 1 FROM person WHERE id = ? AND suspended_at IS NOT NULL';
    return this.database.all(sql, person).length > 0;
  }

  addSignIn({ hash, person, challenge, expiresAt }: SignInPass): void {
    this.database.run('DELETE FROM sign_in WHERE expires_at < ?', Date.now() / 1000);
    this.database.run(
      'INSERT INTO sign_in (hash, person, challenge, expires_at) VALUES (?, ?, ?, ?)',
      hash,
      person,
      challenge,
      expiresAt,
    );
  }

  takeSignIn(hash: string): SignInPass | undefined {
    const rows = this.database.all('DELETE FROM sign_in WHERE hash = ? RETURNING *', hash);
    const pass = passIn(rows);
    return pass && { ...pass, challenge: rows[0].challenge as string };
  }

  addSession({ hash, person, expiresAt }: Pass): void {
    this.database.run('DELETE FROM session WHERE expires_at < ?', Date.now() / 1000);
    this.database.run(
      'INSERT INTO session (hash, person, expires_at) VALUES (?, ?, ?)',
      hash,
      person,
      expiresAt,
    );
  }

  session(hash: string): SessionPass | undefined {
    const rows = this.database.all(
      'SELECT session.*, seen_at FROM session JOIN person ON person.id = person WHERE hash = ?',
      hash,
    );
    const pass = passIn(rows);
    return pass && { ...pass, seenAt: (rows[0].seen_at as number | null) ?? undefined };
  }

  removeSession(hash: string): void {
    this.database.run('DELETE FROM session WHERE hash = ?', hash);
  }

  replaceInvite({ hash, person, inviter, expiresAt }: InvitePass): void {
    this.database.run(
      'INSERT OR REPLACE INTO invite (person, hash, inviter, expires_at) VALUES (?, ?, ?, ?)',
      person,
      hash,
      inviter,
      expiresAt,
    );
    this.database.tellOrganizationsOf(person);
  }

  invite(hash: string): InvitePass | undefined {
    return inviteIn(this.database.all('SELECT * FROM invite WHERE hash = ?', hash));
  }

  inviteFor(person: string): InvitePass | undefined {
    return inviteIn(this.database.all('SELECT * FROM invite WHERE person = ?', person));
  }

  removeInvite(person: string): void {
    this.database.run('DELETE FROM invite WHERE person = ?', person);
    this.database.tellOrganizationsOf(person);
  }
}

const personIn = ([row]: Rows): Person | undefined =>
  row && {
    id: row.id as string,
    name: row.name as string,
    login: (row.login as string | null) ?? undefined,
  };

const passIn = ([row]: Rows): Pass | undefined =>
  row && {
    hash: row.hash as string,
    person: row.person as string,
    expiresAt: row.expires_at as number,
  };

const inviteIn = (rows: Rows): InvitePass | undefined => {
  const pass = passIn(rows);
  return pass && { ...pass, inviter: rows[0].inviter as string };
};

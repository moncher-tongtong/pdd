import type { Pass, Person } from '../../features/account/entities/account.entity.js';
import { AccountRepository } from '../../features/account/interfaces/account-repository.interface.js';
import type { SharedDatabase } from './shared-database.js';

type Rows = ReturnType<SharedDatabase['all']>;

export class SqliteAccountRepository extends AccountRepository {
  constructor(private readonly database: SharedDatabase) {
    super();
  }

  person(id: string): Person | undefined {
    return personIn(this.database.all('SELECT id, name, email FROM person WHERE id = ?', id));
  }

  personWith(email: string): Person | undefined {
    return personIn(this.database.all('SELECT id, name, email FROM person WHERE email = ?', email));
  }

  add({ id, name }: Person): void {
    this.database.run(
      'INSERT INTO person (id, created_at, name) VALUES (?, ?, ?)',
      id,
      Date.now() / 1000,
      name,
    );
  }

  introduce({ id, name, email }: Required<Person>): void {
    this.database.run('UPDATE person SET name = ?, email = ? WHERE id = ?', name, email, id);
  }

  password(person: string): string | undefined {
    const [row] = this.database.all('SELECT password FROM person WHERE id = ?', person);
    return (row?.password as string | null) ?? undefined;
  }

  setPassword(person: string, password: string): void {
    this.database.atomically(() => {
      this.database.run('UPDATE person SET password = ? WHERE id = ?', password, person);
      this.database.run('DELETE FROM session WHERE person = ?', person);
      this.database.run('DELETE FROM invite WHERE person = ?', person);
    });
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

  session(hash: string): Pass | undefined {
    return passIn(this.database.all('SELECT * FROM session WHERE hash = ?', hash));
  }

  removeSession(hash: string): void {
    this.database.run('DELETE FROM session WHERE hash = ?', hash);
  }

  replaceInvite({ hash, person, expiresAt }: Pass): void {
    this.database.run(
      'INSERT OR REPLACE INTO invite (person, hash, expires_at) VALUES (?, ?, ?)',
      person,
      hash,
      expiresAt,
    );
  }

  invite(hash: string): Pass | undefined {
    return passIn(this.database.all('SELECT * FROM invite WHERE hash = ?', hash));
  }

  inviteFor(person: string): Pass | undefined {
    return passIn(this.database.all('SELECT * FROM invite WHERE person = ?', person));
  }

  removeInvite(person: string): void {
    this.database.run('DELETE FROM invite WHERE person = ?', person);
  }
}

const personIn = ([row]: Rows): Person | undefined =>
  row && {
    id: row.id as string,
    name: row.name as string,
    email: (row.email as string | null) ?? undefined,
  };

const passIn = ([row]: Rows): Pass | undefined =>
  row && {
    hash: row.hash as string,
    person: row.person as string,
    expiresAt: row.expires_at as number,
  };

import type { Core } from '../../core/core.ts';
import { transaction } from '../../core/database.ts';
import type { Greeting } from './hello.routes.ts';

export class HelloStore {
  readonly #core: Core;

  constructor(core: Core) {
    this.#core = core;
  }

  greet(): Promise<Greeting> {
    const { database, now } = this.#core;
    return transaction(database, async (client) => {
      await client.query('INSERT INTO hello (said_at) VALUES ($1)', [now()]);
      const { rows } = await client.query<{ count: number }>(
        'SELECT count(*)::integer AS count FROM hello',
      );
      return { text: 'Hello!', count: rows[0]?.count ?? 0 };
    });
  }
}

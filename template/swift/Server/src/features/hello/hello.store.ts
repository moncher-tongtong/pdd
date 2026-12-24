import type { Core } from '../../core/core.ts';
import type { Greeting } from './hello.routes.ts';

export class HelloStore {
  readonly #core: Core;

  constructor(core: Core) {
    this.#core = core;
  }

  greet(): Greeting {
    const { database, now } = this.#core;
    const { lastInsertRowid } = database
      .prepare('INSERT INTO hello (said_at) VALUES (?)')
      .run(now().toISOString());
    return { text: 'Hello!', count: Number(lastInsertRowid) };
  }
}

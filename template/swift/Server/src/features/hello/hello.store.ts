import type { Core } from '../../core/core.ts';

export class HelloStore {
  readonly #core: Core;

  constructor(core: Core) {
    this.#core = core;
  }

  add(): number {
    const { database, now } = this.#core;
    const { lastInsertRowid } = database
      .prepare('INSERT INTO hello (said_at) VALUES (?)')
      .run(now().toISOString());
    return Number(lastInsertRowid);
  }
}

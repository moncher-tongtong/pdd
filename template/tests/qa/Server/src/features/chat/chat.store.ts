import type { Core } from '../../core/core.ts';
import type { Message } from './chat.routes.ts';

export class ChatStore {
  readonly #core: Core;

  constructor(core: Core) {
    this.#core = core;
  }

  async messages(): Promise<Message[]> {
    const { rows } = await this.#core.database.query<Message>(
      'SELECT id, text FROM message ORDER BY id',
    );
    return rows;
  }

  async send(text: string): Promise<void> {
    await this.#core.database.query('INSERT INTO message (text) VALUES ($1)', [text]);
  }
}

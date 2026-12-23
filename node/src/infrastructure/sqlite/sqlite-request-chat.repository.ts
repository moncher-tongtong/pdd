import type { ChatMessage } from '../../features/request-chat/entities/request-chat.entity.js';
import { RequestChatRepository } from '../../features/request-chat/interfaces/request-chat-repository.interface.js';
import type { SqliteDatabase } from './sqlite-database.js';

export class SqliteRequestChatRepository extends RequestChatRepository {
  constructor(private readonly database: SqliteDatabase) {
    super();
  }

  add(requestId: string, { author, name, text }: ChatMessage): void {
    this.database.run(
      'INSERT INTO chat_message (request_id, created_at, author, name, text) VALUES (?, ?, ?, ?, ?)',
      requestId,
      Date.now() / 1000,
      author,
      name ?? null,
      text,
    );
  }

  messages(requestId: string): ChatMessage[] {
    return this.database
      .all('SELECT author, name, text FROM chat_message WHERE request_id = ? ORDER BY id', requestId)
      .map(({ author, name, text }) => ({
        author: author as ChatMessage['author'],
        ...(name !== null && { name: name as string }),
        text: text as string,
      }));
  }

  session(requestId: string): string | undefined {
    const [row] = this.database.all('SELECT session FROM chat_session WHERE request_id = ?', requestId);
    return (row?.session as string | null | undefined) ?? undefined;
  }

  keepSession(requestId: string, session: string | undefined): void {
    this.database.run(
      'INSERT OR REPLACE INTO chat_session (request_id, session) VALUES (?, ?)',
      requestId,
      session ?? null,
    );
  }
}

import type { Assignment } from '../../features/agent/interfaces/agents.interface.js';
import type { ChatMessage } from '../../features/request-chat/entities/request-chat.entity.js';
import { RequestChatRepository } from '../../features/request-chat/interfaces/request-chat-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteRequestChatRepository extends RequestChatRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  add(requestId: string, { author, member, text }: ChatMessage): void {
    this.database.run(
      'INSERT INTO chat_message (request_id, created_at, author, member, text) VALUES (?, ?, ?, ?, ?)',
      requestId,
      Date.now() / 1000,
      author,
      member ?? null,
      text,
    );
  }

  messages(requestId: string): ChatMessage[] {
    return this.database
      .all('SELECT author, member, text FROM chat_message WHERE request_id = ? ORDER BY id', requestId)
      .map(({ author, member, text }) => ({
        author: author as ChatMessage['author'],
        ...(member !== null && { member: member as string }),
        text: text as string,
      }));
  }

  answeredAt(requestId: string): number | undefined {
    const [last] = this.database.all(
      'SELECT author, created_at FROM chat_message WHERE request_id = ? ORDER BY id DESC LIMIT 1',
      requestId,
    );
    return last?.author === 'agent' ? (last.created_at as number) : undefined;
  }

  session(requestId: string, { agent, options }: Assignment, seat: string): string | undefined {
    const [row] = this.database.all(
      'SELECT session FROM chat_session WHERE request_id = ? AND agent = ? AND options = ? AND seat = ?',
      requestId,
      agent,
      JSON.stringify(options),
      seat,
    );
    return (row?.session as string | null | undefined) ?? undefined;
  }

  keepSession(
    requestId: string,
    { agent, options }: Assignment,
    { seat, session }: { seat: string; session: string },
  ): void {
    this.database.run(
      'INSERT OR REPLACE INTO chat_session (request_id, agent, options, seat, session) VALUES (?, ?, ?, ?, ?)',
      requestId,
      agent,
      JSON.stringify(options),
      seat,
      session,
    );
  }

  dropSession(requestId: string): void {
    this.database.run('DELETE FROM chat_session WHERE request_id = ?', requestId);
  }
}

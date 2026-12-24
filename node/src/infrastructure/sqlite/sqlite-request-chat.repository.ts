import type { AgentId } from '../../features/agent/entities/agent.entity.js';
import type { ChatMessage } from '../../features/request-chat/entities/request-chat.entity.js';
import { RequestChatRepository } from '../../features/request-chat/interfaces/request-chat-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteRequestChatRepository extends RequestChatRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  add(requestId: string, { author, name, member, text }: ChatMessage): void {
    this.database.run(
      'INSERT INTO chat_message (request_id, created_at, author, name, member, text) VALUES (?, ?, ?, ?, ?, ?)',
      requestId,
      Date.now() / 1000,
      author,
      name ?? null,
      member ?? null,
      text,
    );
  }

  messages(requestId: string): ChatMessage[] {
    return this.database
      .all('SELECT author, name, member, text FROM chat_message WHERE request_id = ? ORDER BY id', requestId)
      .map(({ author, name, member, text }) => ({
        author: author as ChatMessage['author'],
        ...(name !== null && { name: name as string }),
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

  session(requestId: string, agent: AgentId): string | undefined {
    const [row] = this.database.all(
      'SELECT session FROM chat_session WHERE request_id = ? AND agent = ?',
      requestId,
      agent,
    );
    return (row?.session as string | null | undefined) ?? undefined;
  }

  keepSession(requestId: string, agent: AgentId, session: string): void {
    this.database.run(
      'INSERT OR REPLACE INTO chat_session (request_id, agent, session) VALUES (?, ?, ?)',
      requestId,
      agent,
      session,
    );
  }

  dropSession(requestId: string): void {
    this.database.run('DELETE FROM chat_session WHERE request_id = ?', requestId);
  }

  dropSessions(): void {
    this.database.run('DELETE FROM chat_session');
  }
}

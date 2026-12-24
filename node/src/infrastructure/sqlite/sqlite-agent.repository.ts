import type { AgentId } from '../../features/agent/entities/agent.entity.js';
import { AgentRepository } from '../../features/agent/interfaces/agent-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteAgentRepository extends AgentRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  add(agent: AgentId, author: string): void {
    this.database.run(
      'INSERT INTO agent_choice (created_at, author, agent) VALUES (?, ?, ?)',
      Date.now() / 1000,
      author,
      agent,
    );
  }

  latest(): AgentId | undefined {
    const [row] = this.database.all('SELECT agent FROM agent_choice ORDER BY id DESC LIMIT 1');
    return row?.agent as AgentId | undefined;
  }
}

import type { SQLOutputValue } from 'node:sqlite';
import type { AgentJob, AgentSetting } from '../../features/agent/entities/agent.entity.js';
import { AgentRepository } from '../../features/agent/interfaces/agent-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';
import type { SharedDatabase } from './shared-database.js';

export class SqliteAgentRepository extends AgentRepository {
  constructor(
    private readonly database: ProjectDatabase,
    private readonly shared: SharedDatabase,
    private readonly project: string,
  ) {
    super();
  }

  add(job: AgentJob, setting: AgentSetting, author: string): void {
    this.database.run(
      'INSERT INTO agent_setting (created_at, author, job, body) VALUES (?, ?, ?, ?)',
      Date.now() / 1000,
      author,
      job,
      JSON.stringify(setting),
    );
  }

  latest(job: AgentJob): AgentSetting {
    const sql = 'SELECT body FROM agent_setting WHERE job = ? ORDER BY id DESC LIMIT 1';
    return settingOf(this.database.all(sql, job));
  }

  keepOwn(person: string, job: AgentJob, setting: AgentSetting): void {
    this.shared.run(
      'INSERT OR REPLACE INTO member_agent (project_id, person, job, body) VALUES (?, ?, ?, ?)',
      this.project,
      person,
      job,
      JSON.stringify(setting),
    );
    this.shared.tellOrganizationOf(this.project);
  }

  own(person: string, job: AgentJob): AgentSetting {
    const sql = 'SELECT body FROM member_agent WHERE project_id = ? AND person = ? AND job = ?';
    return settingOf(this.shared.all(sql, this.project, person, job));
  }
}

const settingOf = ([row]: Record<string, SQLOutputValue>[]): AgentSetting =>
  row ? (JSON.parse(row.body as string) as AgentSetting) : {};

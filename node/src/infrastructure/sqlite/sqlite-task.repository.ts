import type { Task, TaskState } from '../../features/task/entities/task.entity.js';
import { TaskRepository } from '../../features/task/interfaces/task-repository.interface.js';
import type { ProjectDatabase } from './project-database.js';

export class SqliteTaskRepository extends TaskRepository {
  constructor(private readonly database: ProjectDatabase) {
    super();
  }

  save({
    id,
    kind,
    requestId,
    ask,
    reason,
    hosting,
    prdVersion,
    createdAt,
    state,
    votes,
    replaced,
  }: Task): void {
    this.database.run(
      `INSERT INTO task (id, kind, request_id, ask, reason, hosting, prd_id, created_at, state, votes, replaced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET prd_id = excluded.prd_id, state = excluded.state, votes = excluded.votes,
         replaced = excluded.replaced`,
      id,
      kind,
      requestId,
      ask ? JSON.stringify(ask) : null,
      reason ?? null,
      hosting ? JSON.stringify(hosting) : null,
      prdVersion,
      createdAt,
      state,
      JSON.stringify(votes),
      JSON.stringify(replaced),
    );
  }

  findAll(): Task[] {
    return this.database.all('SELECT * FROM task ORDER BY rowid').map(taskIn);
  }

  of(requestId: string): Task[] {
    return this.database.all('SELECT * FROM task WHERE request_id = ? ORDER BY rowid', requestId).map(taskIn);
  }
}

const taskIn = (row: ReturnType<ProjectDatabase['all']>[number]): Task => ({
  id: row.id as string,
  kind: row.kind as Task['kind'],
  requestId: row.request_id as string,
  ask: row.ask ? (JSON.parse(row.ask as string) as Task['ask']) : undefined,
  reason: (row.reason as string | null) ?? undefined,
  hosting: row.hosting ? (JSON.parse(row.hosting as string) as Task['hosting']) : undefined,
  prdVersion: row.prd_id as number,
  createdAt: row.created_at as number,
  state: row.state as TaskState,
  votes: JSON.parse(row.votes as string) as Task['votes'],
  replaced: JSON.parse(row.replaced as string) as Task['replaced'],
});

import type { Task } from '../entities/task.entity.js';

export abstract class TaskRepository {
  /** 같은 id가 있으면 갈아 끼워요. */
  abstract save(task: Task): void;
  /** 먼저 올라온 것부터 돌려줘요. */
  abstract findAll(): Task[];
  /** 요청 하나에 올라온 것을 먼저 올라온 것부터 돌려줘요. */
  abstract of(requestId: string): Task[];
}

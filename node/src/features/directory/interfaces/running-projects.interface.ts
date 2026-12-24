import type { INestApplicationContext } from '@nestjs/common';
import type { Observable } from 'rxjs';
import type { Topic } from '../../live/entities/live.entity.js';

export interface ProjectChange {
  project: string;
  topic: Topic;
}

/** 프로젝트마다 떠 있는 앱이에요. */
export abstract class RunningProjects {
  abstract readonly changes: Observable<ProjectChange>;
  /** 그 프로젝트의 앱에 `person`으로서 물어요. */
  abstract ask<Answer>(
    project: string,
    person: string,
    question: (app: INestApplicationContext) => Answer,
  ): Promise<Answer>;
}

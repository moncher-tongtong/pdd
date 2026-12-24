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
  /** 그 프로젝트의 앱에 물어요. 묻는 사람은 지금 하는 일을 시킨 사람이에요. */
  abstract ask<Answer>(project: string, question: (app: INestApplicationContext) => Answer): Promise<Answer>;
  /** 이미 받은 요청을 모두 마친 뒤에 물어요. 이어서 알리는 응답은 끝나지 않아서 기다리지 않아요. */
  abstract askWhenIdle<Answer>(
    project: string,
    question: (app: INestApplicationContext) => Answer,
  ): Promise<Answer>;
  /** 떠 있으면 그 프로젝트의 앱을 닫아요. 이어서 알리던 응답과 데이터베이스까지 놓아요. */
  abstract close(project: string): Promise<void>;
}

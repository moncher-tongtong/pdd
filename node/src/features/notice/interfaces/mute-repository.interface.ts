import type { Observable } from 'rxjs';

/** 프로젝트마다 알림을 끈 사람이에요. */
export abstract class MuteRepository {
  /** 알림을 끄거나 켠 사람의 id를 알려요. */
  abstract readonly changes: Observable<string>;
  abstract has(project: string, person: string): boolean;
  /** 껐던 알림을 다시 켠 때예요. */
  abstract removedAt(project: string, person: string): number | undefined;
  abstract add(project: string, person: string): void;
  abstract remove(project: string, person: string): void;
}

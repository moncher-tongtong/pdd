import type { DatabaseSync } from 'node:sqlite';

/** 모든 기능이 받는 것이에요. 테스트는 메모리 데이터베이스와 정해진 시각을 넣어요. */
export interface Core {
  database: DatabaseSync;
  now: () => Date;
}

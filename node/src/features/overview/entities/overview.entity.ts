import type { OVERVIEW_TOPICS } from '../constants/overview.constant.js';

export interface OverviewChange {
  topic: (typeof OVERVIEW_TOPICS)[number];
  /** 어느 프로젝트의 것인지예요. `directory`면 없어요. */
  project?: string;
}

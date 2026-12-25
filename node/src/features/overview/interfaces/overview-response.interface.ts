import type { Project } from '../../directory/entities/directory.entity.js';
import type { Notice } from '../../notice/entities/notice.entity.js';
import type { TaskResponse } from '../../task/interfaces/task-response.interface.js';
import type { Work } from '../../work/entities/work.entity.js';

/** 모은 것마다 어느 프로젝트의 것인지 붙여요. */
export type OverviewProject = Pick<Project, 'id' | 'name'>;

/** 늘어놓을 결정이라 결정하면서 볼 것은 싣지 않아요. */
export interface OverviewTask extends Omit<TaskResponse, 'prd' | 'toSee' | 'serverPlan'> {
  project: OverviewProject;
}

export interface OverviewTasksResponse {
  /** 내가 결정할 차례인 것이에요. 먼저 올라온 것부터예요. */
  mine: OverviewTask[];
  /** 다른 사람을 기다리는 것이에요. 먼저 올라온 것부터예요. */
  others: OverviewTask[];
  /** 끝난 것이에요. 나중에 끝난 것부터예요. */
  closed: OverviewTask[];
  /** 읽지 못해서 빠진 프로젝트가 있으면 알리는 말이에요. */
  problem?: string;
}

export interface OverviewWork extends Work {
  project: OverviewProject;
}

export interface OverviewNotice extends Notice {
  /** 같은 일이면 다시 물어도 같아요. */
  id: string;
  project: OverviewProject;
  /** 어느 프로젝트의 일인지 제목 아래에 적는 이름이에요. 프로젝트 하나만 쓰는 사람에게는 적지 않아요. */
  subtitle?: string;
  /** 그 프로젝트가 있는 워크스페이스의 id예요. */
  workspace: string;
}

export interface WorkspaceWaiting {
  id: string;
  /** 그 워크스페이스에서 내가 결정할 차례인 것의 수예요. */
  waiting: number;
}

export interface OverviewNoticesResponse {
  /** 다음에 물을 때 `after`로 보낼 때예요. */
  cursor: number;
  /** 지난번에 물은 뒤로 새로 생긴 일이에요. 먼저 일어난 것부터예요. */
  notices: OverviewNotice[];
  workspaces: WorkspaceWaiting[];
  /** 읽지 못해서 빠진 프로젝트가 있으면 알리는 말이에요. */
  problem?: string;
}

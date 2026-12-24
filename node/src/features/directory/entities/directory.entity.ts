import type { Team } from '../../team/entities/team.entity.js';
import type { GRADES } from '../constants/directory.constant.js';

export type Grade = (typeof GRADES)[number];

/** 한 사람이 프로젝트와 그 프로젝트가 있는 워크스페이스에서 무엇인지예요. 들어가 있지 않으면 비어 있어요. */
export interface Standing {
  workspace?: Grade;
  project?: Grade;
}

/** 고객 하나예요. 다른 조직의 사람은 있는 줄도 몰라요. */
export interface Organization {
  id: string;
  name: string;
  /** 관리자의 id예요. 조직의 모든 워크스페이스에서도 관리자예요. */
  managers: string[];
}

/** 한 조직 안에서 사람과 프로젝트를 모아 두는 곳이에요. */
export interface Workspace {
  id: string;
  organization: string;
  name: string;
  members: { id: string; manages: boolean }[];
}

/** 자기 사람과 규칙, 데이터를 따로 가진 앱 저장소 하나예요. */
export interface Project {
  id: string;
  workspace: string;
  name: string;
  /** 앱 저장소의 절대 경로예요. */
  folder: string;
  /** 초대한 사람만 있는 줄 알아요. 아니면 워크스페이스의 구성원이 보고 들어와요. */
  private: boolean;
  /** 보관한 때예요. 1970년부터 센 초예요. 보관한 프로젝트는 되살릴 때까지 아무도 볼 수 없어요. */
  archivedAt?: number;
}

/** 한 사람이 있는 줄 아는 프로젝트와, 거기서 그 사람이 무엇인지예요. */
export interface KnownProject {
  project: Project;
  team: Team;
  standing: Standing;
  /** 들어가면 무엇이 되는지예요. 들어가도 달라지지 않으면 없어요. */
  enters?: Grade;
}

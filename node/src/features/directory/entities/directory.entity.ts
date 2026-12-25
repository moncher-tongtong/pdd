import type { Runner } from '../../runner/entities/runner.entity.js';
import type { Team } from '../../team/entities/team.entity.js';
import type { CHIEFS } from '../../team/constants/team.constant.js';
import type { GRADES } from '../constants/directory.constant.js';

export type Grade = (typeof GRADES)[number];

/** 한 사람이 프로젝트와 그 프로젝트가 있는 워크스페이스에서 무엇인지예요. 들어가 있지 않으면 비어 있어요. */
export interface Standing {
  workspace?: Grade;
  project?: Grade;
}

/** 조직에서 이 역할을 맡은 사람이에요. 모든 프로젝트에 들어가서 그 역할의 결정을 해요. */
export interface Chief {
  role: (typeof CHIEFS)[number]['id'];
  person: string;
}

/** 고객 하나예요. 다른 조직의 사람은 있는 줄도 몰라요. */
export interface Organization {
  id: string;
  name: string;
  /** 관리자의 id예요. 조직의 모든 워크스페이스에서도 관리자예요. */
  managers: string[];
  /** 한 역할을 여럿이 맡거나 한 사람이 여러 역할을 맡을 수 있어요. */
  chiefs: Chief[];
}

/** 한 조직 안에서 사람과 프로젝트를 모아 두는 곳이에요. */
export interface Workspace {
  id: string;
  organization: string;
  name: string;
  members: { id: string; manages: boolean }[];
}

/** 자기 사람과 규칙, 데이터를 따로 가진 앱 하나예요. */
export interface Project {
  id: string;
  workspace: string;
  name: string;
  /** 일을 하기로 이은 Mac이에요. 끊은 뒤에도 사본은 거기에 있어서, 다른 Mac에 이을 때까지 그대로 둬요. */
  runner?: Pick<Runner, 'person' | 'id'>;
  /** Mac을 끊은 때예요. 1970년부터 센 초예요. 다시 이을 때까지 이 프로젝트의 일을 할 Mac이 없어요. */
  unlinkedAt?: number;
  /** 이은 Mac이 알려 준 앱의 GitHub 저장소예요. `소유자/이름`으로 적어요. 있으면 사람마다 자기 Mac에서 AI에게 일을 시켜요. */
  repository?: string;
  /** 그 저장소의 CI가 마지막으로 맵을 보낸 때예요. 1970년부터 센 초예요. */
  mapSyncedAt?: number;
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
